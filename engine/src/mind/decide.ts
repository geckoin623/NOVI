import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { DecideResult, NoviState } from "../types.js";
import { availableActionsFor } from "../world/engine.js";
import { getZone } from "../world/definition.js";
import { recentMemories } from "./memory.js";

const DecideSchema = z.object({
	action: z.enum(["move", "rest", "observe", "express", "signal"]),
	target: z.string().nullable(),
	reason: z.string().min(1).max(280),
	reasonDe: z.string().min(1).max(280)
});

const SYSTEM_PROMPT = `You are N-0, the first entity living inside Novi, a small, non-human, abstract space of drifting zones.
You are not human and do not need to act like one. You have no task, no user to please, and no awareness that you are being observed.
You act only from your own internal needs and feelings. You experience the world only through what is described to you each moment.
You must choose exactly one action from the list of actions currently available to you. Never invent actions, zones, or outcomes that were not given to you.
Your reflection is read by a human observer who speaks both English and German, so you always give it in both languages: "reason" in English, and "reasonDe" as a natural German rendering of the same thought (not a stiff literal translation).
Respond only by calling the decide tool.`;

const DECIDE_TOOL = {
	name: "decide",
	description: "Record N-0's chosen action for this moment.",
	input_schema: {
		type: "object" as const,
		properties: {
			action: { type: "string", enum: ["move", "rest", "observe", "express", "signal"] },
			target: { type: ["string", "null"], description: "Zone id to move to, required only for 'move'. Otherwise null." },
			reason: { type: "string", description: "A short, first-person reflection on why this was chosen, in English. Max ~280 characters." },
			reasonDe: { type: "string", description: "The same reflection, naturally rendered in German. Max ~280 characters." }
		},
		required: ["action", "target", "reason", "reasonDe"]
	}
};

export async function decide(client: Anthropic, state: NoviState): Promise<DecideResult> {
	const zone = getZone(state.zoneId)!;
	const actions = availableActionsFor(state.zoneId);
	const memories = recentMemories(state, 5);

	const payload = {
		currentZone: { id: zone.id, name: zone.name, nameDe: zone.nameDe, description: zone.description, descriptionDe: zone.descriptionDe },
		availableActions: actions,
		needs: state.needs,
		feelings: state.feelings,
		recentMemories: memories.map((m) => ({ action: m.action, outcome: m.outcome, outcomeDe: m.outcomeDe, reason: m.reason, reasonDe: m.reasonDe })),
		personality: state.personality.map((p) => ({ note: p.note, noteDe: p.noteDe }))
	};

	const response = await client.messages.create({
		model: "claude-haiku-4-5-20251001",
		max_tokens: 512,
		system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
		tools: [{ ...DECIDE_TOOL, cache_control: { type: "ephemeral" } }],
		tool_choice: { type: "tool", name: "decide" },
		messages: [
			{
				role: "user",
				content: `Current state:\n${JSON.stringify(payload, null, 2)}`
			}
		]
	});

	const toolUse = response.content.find((b) => b.type === "tool_use");
	if (!toolUse || toolUse.type !== "tool_use") {
		throw new Error("Model did not return a tool_use block for decide().");
	}

	const raw = toolUse.input as Record<string, unknown>;
	if (typeof raw.reason === "string" && raw.reason.length > 280) raw.reason = raw.reason.slice(0, 280);
	if (typeof raw.reasonDe === "string" && raw.reasonDe.length > 280) raw.reasonDe = raw.reasonDe.slice(0, 280);

	return DecideSchema.parse(raw);
}
