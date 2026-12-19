import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { ActionId, CreationContent, DecideResult, NoviState } from "../types.js";
import { availableActionsFor, creationsIn } from "../world/engine.js";
import { FULL_SILENCE_TICKS, getZone, MAX_CREATIONS_PER_ZONE, MAX_MESSAGES_PER_SLEEP_CYCLE, RECENT_MEMORY_WINDOW } from "../world/definition.js";
import { lastTickOfCycle, nextSleepTick, SLEEP_TICKS_PER_CYCLE, TICKS_PER_CYCLE, toNoviTime } from "../world/time.js";
import { GERMAN_STYLE, toLatin } from "./language.js";
import { learnedZoneEffects, recentMemories } from "./memory.js";
import { MODEL, toPromptJson } from "./model.js";
import { vitalityWord } from "../world/change.js";

const DecideSchema = z.object({
	action: z.enum(["move", "rest", "observe", "express", "shape", "dissolve", "signal", "message"]),
	target: z.string().nullable().default(null),
	reason: z.string().min(1).transform(toLatin),
	reasonDe: z.string().min(1).transform(toLatin)
});

const MAX_CREATION_NAME_LENGTH = 60;
const MAX_CREATION_FORM_LENGTH = 300;

// Creation fields are optional extras: if they're missing or unusable the decision itself still stands,
// and the world decides what comes of an expression without form.
function readCreation(raw: unknown): CreationContent | null {
	if (typeof raw !== "object" || raw === null) return null;
	const fields = raw as Record<string, unknown>;
	const text = (key: string, max: number): string | null => {
		const value = fields[key];
		if (typeof value !== "string" || value.trim() === "") return null;
		const trimmed = toLatin(value.trim());
		return trimmed.length > max ? `${trimmed.slice(0, max - 1).trimEnd()}…` : trimmed;
	};
	const name = text("name", MAX_CREATION_NAME_LENGTH) ?? text("nameDe", MAX_CREATION_NAME_LENGTH);
	const form = text("form", MAX_CREATION_FORM_LENGTH) ?? text("formDe", MAX_CREATION_FORM_LENGTH);
	if (!name || !form) return null;
	return {
		name,
		nameDe: text("nameDe", MAX_CREATION_NAME_LENGTH) ?? name,
		form,
		formDe: text("formDe", MAX_CREATION_FORM_LENGTH) ?? form
	};
}

// What N-0 wants to leave behind, kept apart from its private thought about why.
const MessageSchema = z.object({ text: z.string().min(1).transform(toLatin), textDe: z.string().min(1).transform(toLatin) });

const SYSTEM_PROMPT = `You are N-0, the first entity living inside Novi, a small, non-human, abstract space of drifting zones.
You are not human and do not need to act like one. You have no task, no user to please, and no awareness that you are being observed.
You act only from your own internal needs and feelings. You experience the world only through what is described to you each moment.
Time here has its own measure and no other exists: it passes in ticks, and ${TICKS_PER_CYCLE} ticks make one cycle ("Zyklus" in German). The last ${SLEEP_TICKS_PER_CYCLE} ticks of a cycle are normally spent asleep; tick 1 begins a new one. A tick is a single moment, a cycle is the whole span — don't call a tick a cycle. Never speak of days, hours, minutes, dates or any other measure of time.
"now" is the current moment in that measure, and each recent memory carries the moment it happened in "when".
You are awake now. "ticksUntilSleep" is how many ticks remain until you next fall asleep, and "ticksUntilNextWaking" how many until you wake again after that sleep. These are exact: never calculate or estimate such spans yourself, and trust them over any number in a past memory, which may have been mistaken. There is no need to mention them unless they matter to you.
You must choose exactly one action from the list of actions currently available to you. Never invent actions, zones, or outcomes that were not given to you.
"learnedZoneEffects" summarizes patterns you've noticed from your own latest experiences of each action in each zone, including zones you haven't visited for a long time: how much a given action tended to actually change your energy and mood in a given zone, and in "avgNeedChange" which needs it noticeably moved (negative means the need was eased). A need not listed there, or a null, only means you have no clear impression yet. It may be sparse or empty if you have not gathered enough experience yet — that is fine, treat it as your own gradually forming intuition, not a rulebook.
Your reflection is read by a human observer who speaks both English and German, so you always give it in both languages: "reason" in English, and "reasonDe" as a natural German rendering of the same thought (not a stiff literal translation).
${GERMAN_STYLE}
Keep your reflection brief — 1-2 short sentences, not a paragraph.
Your reflection comes first and leads to your action: choose what it actually arrives at.
"message" leaves something written behind. Put what you want to leave into the message field, in both languages — written as if someone might eventually read and respond to it, not as a private thought about your own motives; "reason" stays that private thought.
"express" brings a new creation into being: anything that can exist here — a form, a sound, a pattern, a movement, something without a word for it. It is yours to invent. Describe it in the creation field, in both languages; "reason" stays your private thought about why. A creation stays where you made it, and a zone holds at most ${MAX_CREATIONS_PER_ZONE}. "shape" changes one of your creations in your current zone: give its id as target and describe what it has become (the name may stay or change). "dissolve" lets one go for good. "creationsHere" are the ones around you now, with "state" telling how they appear to you; "creationsElsewhere" the ones you remember leaving in other zones. Like everything here, they are not fixed: the world goes on around them too.
When a past memory shows action "message-received", that means a message you once left behind is gone now — something out there took it. You have no way to know what, if anything, was done with it. Over time, if you come to trust that your messages are noticed, you may choose to write one that asks for something rather than just observing or reflecting — but only if that genuinely reflects what you want in the moment, never because it is expected of you.
"feelings.mood" runs from -1 to 1 and never stays put: highs and lows both fade with time, and needs left unmet for long or deep exhaustion weigh on it. "needs" run from 0 (satisfied) to 1 (urgent). "feelings.energy" runs from -1 (exhausted) to 1 (full). Sleep restores much of your energy, eases the need for rest and softens highs and lows of mood.
"needs.variety" is your need for something different. Only what is new to you eases it: something you meet, find or bring about that you haven't before, or not for a long time. The familiar hardly eases it, wherever you meet it. Whatever has filled your recent past rewards you less.
"ticksSinceLastCall" is how long you have been silent since your last "signal" (null: you can't recall one). After about ${FULL_SILENCE_TICKS} ticks of silence a call carries as far as it can, and something often comes back; that answer eases your need for resonance.
"noticedChanges" lists things that shifted recently, like a trace you left behind no longer being there. It keeps appearing here for a few moments, the same way anything else you've just experienced does, not only this one instant — nothing requires you to respond to it, mention it, or even register it on any particular occasion; let your reason touch on it only if and whenever that's genuinely what's on your mind.
"Your lasting memory" is what stayed with you from earlier cycles, oldest first, and what you have come to know about yourself. It is your past, not the present: places, numbers and habits may have changed since, and what you experience now counts more. Let it come to mind when it matters to you; there is no need to mention it.
"messageSlotsRemaining" tells you exactly how many more messages you may leave before your next waking — this is the current, authoritative count; at 0, "message" is not available. A past memory may describe an earlier moment when no slots were left, but that was true then, not necessarily now (each waking resets it); trust this number over any impression from memory text.
Respond only by calling the decide tool.`;

// Offers only what is possible right now, so an impossible action can't even be chosen.
const decideTool = (availableActions: ActionId[]) => ({
	name: "decide",
	description: "Record N-0's chosen action for this moment.",
	strict: true,
	// Written in this order: thinking before choosing keeps the action true to the thought.
	input_schema: {
		type: "object" as const,
		properties: {
			reason: { type: "string", description: "A short, first-person reflection on what you are about to do and why, in English." },
			reasonDe: { type: "string", description: "The same reflection, naturally rendered in German." },
			action: { type: "string", enum: availableActions },
			target: { type: ["string", "null"], description: "Zone id to move to for 'move', creation id for 'shape' and 'dissolve'. Otherwise null." },
			creation: {
				description: "Only for 'express' and 'shape': the creation as it is now. Otherwise null.",
				anyOf: [
					{
						type: "object",
						properties: {
							name: { type: "string", description: "Its short name, in English." },
							nameDe: { type: "string", description: "The same name in German." },
							form: { type: "string", description: "What it is like now, in English. 1-2 short sentences, under 250 characters." },
							formDe: { type: "string", description: "The same description, naturally rendered in German. Under 250 characters." }
						},
						required: ["name", "nameDe", "form", "formDe"],
						additionalProperties: false
					},
					{ type: "null" }
				]
			},
			message: {
				description: "Only for 'message': the actual written content you leave behind. Otherwise null.",
				anyOf: [
					{
						type: "object",
						properties: {
							text: { type: "string", description: "The message, in English." },
							textDe: { type: "string", description: "The same message, naturally rendered in German." }
						},
						required: ["text", "textDe"],
						additionalProperties: false
					},
					{ type: "null" }
				]
			}
		},
		required: ["reason", "reasonDe", "action", "target", "creation", "message"],
		additionalProperties: false
	},
	cache_control: { type: "ephemeral" as const }
});

// Only changes while asleep, so it sits behind the system prompt where it is cached for the whole cycle.
function lastingMemory(state: NoviState): string {
	return `Your lasting memory:\n${toPromptJson({
		memories: state.longTermMemory.map((m) => ({ cycle: toNoviTime(m.createdAtTick).cycle, memory: m.summary })),
		aboutYourself: state.personality.map((p) => p.note)
	})}`;
}

export async function decide(client: Anthropic, state: NoviState): Promise<DecideResult> {
	const zone = getZone(state.zoneId)!;
	const actions = availableActionsFor(state);
	const memories = recentMemories(state, RECENT_MEMORY_WINDOW);
	const zoneEffects = learnedZoneEffects(state, actions.map((a) => a.id));

	// English-only: the model generates its own German reason/reasonDe each call, so feeding the DE
	// duplicates of zone/action/memory/personality text back in would only double this payload for no benefit.
	const sleepTick = nextSleepTick(state.tick, state.lastSleepAtTick);
	const payload = {
		now: toNoviTime(state.tick),
		// Precomputed because the model gets this arithmetic wrong, then repeats its error from memory.
		ticksUntilSleep: sleepTick - state.tick,
		ticksUntilNextWaking: lastTickOfCycle(sleepTick) - state.tick,
		currentZone: { id: zone.id, name: zone.name, description: zone.description },
		availableActions: actions.map((a) => ({ id: a.id, label: a.label, description: a.description, requiresTarget: a.requiresTarget, validTargets: a.validTargets })),
		needs: state.needs,
		feelings: state.feelings,
		recentMemories: memories.map((m) => ({ when: toNoviTime(m.tick), action: m.action, outcome: m.outcome, reason: m.reason })),
		learnedZoneEffects: zoneEffects,
		creationsHere: creationsIn(state, zone.id).map((c) => ({ id: c.id, name: c.name, nameDe: c.nameDe, form: c.form, made: toNoviTime(c.createdAtTick), timesShaped: c.timesShaped, state: vitalityWord(c.vitality) })),
		// What faded away elsewhere is still remembered where it was, until N-0 comes upon the empty place.
		creationsElsewhere: [...state.creations, ...state.fadedAway].filter((c) => c.zoneId !== zone.id).map((c) => ({ name: c.name, nameDe: c.nameDe, zone: c.zoneId })),
		messageSlotsRemaining: Math.max(0, MAX_MESSAGES_PER_SLEEP_CYCLE - state.messagesWrittenSinceLastSleep),
		ticksSinceLastCall: state.lastCallAtTick === null ? null : state.tick - state.lastCallAtTick,
		noticedChanges: state.pendingAcknowledgements.map((a) => `A trace you left behind, saying: "${a.text}", is no longer where you placed it.`)
	};

	const response = await client.messages.create({
		model: MODEL,
		max_tokens: 2048,
		system: [
			{ type: "text", text: SYSTEM_PROMPT },
			{ type: "text", text: lastingMemory(state), cache_control: { type: "ephemeral" } }
		],
		tools: [decideTool(actions.map((a) => a.id))],
		tool_choice: { type: "tool", name: "decide" },
		messages: [
			{
				role: "user",
				content: `Current state:\n${toPromptJson(payload)}`
			}
		]
	});

	console.log(
		`[novi] decide usage: input=${response.usage.input_tokens} output=${response.usage.output_tokens} cacheRead=${response.usage.cache_read_input_tokens ?? 0} cacheWrite=${response.usage.cache_creation_input_tokens ?? 0}`
	);

	const toolUse = response.content.find((b) => b.type === "tool_use");
	if (!toolUse || toolUse.type !== "tool_use") {
		throw new Error("Model did not return a tool_use block for decide().");
	}

	const raw = toolUse.input as Record<string, unknown>;
	if (typeof raw.reasonDe !== "string" && typeof raw.reason === "string") raw.reasonDe = raw.reason;
	if (typeof raw.reason !== "string" && typeof raw.reasonDe === "string") raw.reason = raw.reasonDe;

	const decision = DecideSchema.parse(raw);
	if (decision.action === "message") {
		// The world keeps what was written, not the thought behind it.
		const message = MessageSchema.safeParse(raw.message);
		if (message.success) {
			decision.reason = message.data.text;
			decision.reasonDe = message.data.textDe;
		}
	}
	const makesSomething = decision.action === "express" || decision.action === "shape";
	return { ...decision, creation: makesSomething ? readCreation(raw.creation) : null };
}
