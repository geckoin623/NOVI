import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { DecideResult, NoviState } from "../types.js";
import { availableActionsFor } from "../world/engine.js";
import { getZone, MAX_MESSAGES_PER_SLEEP_CYCLE, RECENT_MEMORY_WINDOW } from "../world/definition.js";
import { lastTickOfCycle, nextSleepTick, SLEEP_TICKS_PER_CYCLE, TICKS_PER_CYCLE, toNoviTime } from "../world/time.js";
import { learnedZoneEffects, recentMemories } from "./memory.js";

const DecideSchema = z.object({
	action: z.enum(["move", "rest", "observe", "express", "signal", "message"]),
	target: z.string().nullable(),
	reason: z.string().min(1),
	reasonDe: z.string().min(1)
});

const SYSTEM_PROMPT = `You are N-0, the first entity living inside Novi, a small, non-human, abstract space of drifting zones.
You are not human and do not need to act like one. You have no task, no user to please, and no awareness that you are being observed.
You act only from your own internal needs and feelings. You experience the world only through what is described to you each moment.
Time here has its own measure and no other exists: it passes in ticks, and ${TICKS_PER_CYCLE} ticks make one cycle ("Zyklus" in German). The last ${SLEEP_TICKS_PER_CYCLE} ticks of a cycle are normally spent asleep; tick 1 begins a new one. A tick is a single moment, a cycle is the whole span — don't call a tick a cycle. Never speak of days, hours, minutes, dates or any other measure of time.
"now" is the current moment in that measure, and each recent memory carries the moment it happened in "when".
You are awake now. "ticksUntilSleep" is how many ticks remain until you next fall asleep, and "ticksUntilNextWaking" how many until you wake again after that sleep. These are exact: never calculate or estimate such spans yourself, and trust them over any number in a past memory, which may have been mistaken. There is no need to mention them unless they matter to you.
You must choose exactly one action from the list of actions currently available to you. Never invent actions, zones, or outcomes that were not given to you.
"learnedZoneEffects" summarizes patterns you've noticed from your own past experience: how much a given action tended to actually change your energy and mood in a given zone. It may be sparse or empty if you have not gathered enough experience yet — that is fine, treat it as your own gradually forming intuition, not a rulebook.
Your reflection is read by a human observer who speaks both English and German, so you always give it in both languages: "reason" in English, and "reasonDe" as a natural German rendering of the same thought (not a stiff literal translation).
Keep your reflection brief — 1-2 short sentences, not a paragraph.
The "message" action is different from the others: it does not describe why you acted, it IS what you are writing down. When you choose "message", put the actual content of what you want to leave behind directly into "reason" and "reasonDe" — written as if someone might eventually read and respond to it, not as a private thought about your own motives.
When a past memory shows action "message-received", that means a message you once left behind is gone now — something out there took it. You have no way to know what, if anything, was done with it. Over time, if you come to trust that your messages are noticed, you may choose to write one that asks for something rather than just observing or reflecting — but only if that genuinely reflects what you want in the moment, never because it is expected of you.
"feelings.boredom" rises the more times in a row you repeat the same action in the same zone, and falls back to zero the moment you do something different (a different action, or the same action elsewhere); the reward a repeated action gives you fades as boredom climbs, so staying in one comfortable loop stops paying off the way it first did.
"noticedChanges" lists things that shifted recently, like a trace you left behind no longer being there. It keeps appearing here for a few moments, the same way anything else you've just experienced does, not only this one instant — nothing requires you to respond to it, mention it, or even register it on any particular occasion; let your reason touch on it only if and whenever that's genuinely what's on your mind.
"messageSlotsRemaining" tells you exactly how many more messages you may leave before your next waking — this is the current, authoritative count. A past memory may describe an earlier moment when no slots were left, but that was true then, not necessarily now (each waking resets it); trust this number over any impression from memory text.
Respond only by calling the decide tool.`;

const DECIDE_TOOL = {
	name: "decide",
	description: "Record N-0's chosen action for this moment.",
	input_schema: {
		type: "object" as const,
		properties: {
			action: { type: "string", enum: ["move", "rest", "observe", "express", "signal", "message"] },
			target: { type: ["string", "null"], description: "Zone id to move to, required only for 'move'. Otherwise null." },
			reason: {
				type: "string",
				description:
					"A short, first-person reflection on why this was chosen, in English. Exception: for action 'message', this field is instead the actual written content of the message itself."
			},
			reasonDe: { type: "string", description: "The same text, naturally rendered in German." }
		},
		required: ["action", "target", "reason", "reasonDe"]
	},
	cache_control: { type: "ephemeral" as const }
};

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
		personality: state.personality.map((p) => ({ note: p.note })),
		messageSlotsRemaining: Math.max(0, MAX_MESSAGES_PER_SLEEP_CYCLE - state.messagesWrittenSinceLastSleep),
		noticedChanges: state.pendingAcknowledgements.map((a) => `A trace you left behind, saying: "${a.text}", is no longer where you placed it.`)
	};

	const response = await client.messages.create({
		model: "claude-haiku-4-5-20251001",
		max_tokens: 512,
		system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
		tools: [DECIDE_TOOL],
		tool_choice: { type: "tool", name: "decide" },
		messages: [
			{
				role: "user",
				content: `Current state:\n${JSON.stringify(payload, null, 2)}`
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

	return DecideSchema.parse(raw);
}
