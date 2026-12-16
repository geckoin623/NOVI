import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { DecideResult, NoviState } from "../types.js";
import { availableActionsFor } from "../world/engine.js";
import { getZone } from "../world/definition.js";
import { recentMemories } from "./memory.js";

const DecideSchema = z.object({
	action: z.enum(["move", "rest", "observe", "express", "signal"]),
	target: z.string().nullable(),
	reason: z.string().min(1).max(280)
});

const SYSTEM_PROMPT = `You are N-0, the first entity living inside Novi, a small, non-human, abstract space of drifting zones.
You are not human and do not need to act like one. You have no task, no user to please, and no awareness that you are being observed.
You act only from your own internal needs and feelings. You experience the world only through what is described to you each moment.
You must choose exactly one action from the list of actions currently available to you. Never invent actions, zones, or outcomes that were not given to you.
Respond only by calling the decide tool.`;

const DECIDE_TOOL = {
	name: "decide",
	description: "Record N-0's chosen action for this moment.",
	input_schema: {
		type: "object" as const,
		properties: {
			action: { type: "string", enum: ["move", "rest", "observe", "express", "signal"] },
			target: { type: ["string", "null"], description: "Zone id to move to, required only for 'move'. Otherwise null." },
			reason: { type: "string", description: "A short, first-person reflection on why this was chosen. Max ~280 characters." }
		},
		required: ["action", "target", "reason"]
	}
};

export async function decide(client: Anthropic, state: NoviState): Promise<DecideResult> {
	const zone = getZone(state.zoneId)!;
	const actions = availableActionsFor(state.zoneId);
	const memories = recentMemories(state, 5);

	const payload = {
		currentZone: { id: zone.id, name: zone.name, description: zone.description },
		availableActions: actions,
		needs: state.needs,
		feelings: state.feelings,
		recentMemories: memories.map((m) => ({ action: m.action, outcome: m.outcome, reason: m.reason })),
		personality: state.personality.map((p) => p.note)
	};

	const response = await client.messages.create({
		model: "claude-sonnet-5",
		max_tokens: 512,
		system: SYSTEM_PROMPT,
		tools: [DECIDE_TOOL],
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

	return DecideSchema.parse(toolUse.input);
}
