import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { NoviState, SleepResult } from "../types.js";
import { shortTermMemorySinceLastSleep } from "./memory.js";

const SleepSchema = z.object({
	promotedSummaries: z.array(z.string().max(200)).max(5),
	personalityNote: z.string().max(200).nullable()
});

const SYSTEM_PROMPT = `You are the sleep process of N-0, an entity living in Novi.
Review what happened during the day and decide what is actually worth remembering long-term.
Most days are not significant — it is fine to promote zero summaries.
Only add a personality note if a genuine, lasting pattern in behavior or preference has emerged; otherwise return null.
Respond only by calling the sleep tool.`;

const SLEEP_TOOL = {
	name: "sleep",
	description: "Record what from today should be kept long-term.",
	input_schema: {
		type: "object" as const,
		properties: {
			promotedSummaries: {
				type: "array",
				items: { type: "string" },
				description: "0-5 short, first-person long-term memory summaries worth keeping. Empty array if nothing stands out."
			},
			personalityNote: {
				type: ["string", "null"],
				description: "A short note on a lasting personality shift, or null if nothing has genuinely changed."
			}
		},
		required: ["promotedSummaries", "personalityNote"]
	}
};

export async function sleep(client: Anthropic, state: NoviState): Promise<SleepResult> {
	const dayMemories = shortTermMemorySinceLastSleep(state);

	if (dayMemories.length === 0) {
		return { promotedSummaries: [], personalityNote: null };
	}

	const payload = {
		existingLongTermMemory: state.longTermMemory.map((m) => m.summary),
		existingPersonality: state.personality.map((p) => p.note),
		dayMemories: dayMemories.map((m) => ({ action: m.action, outcome: m.outcome, reason: m.reason, moodDelta: m.moodDelta }))
	};

	const response = await client.messages.create({
		model: "claude-sonnet-5",
		max_tokens: 512,
		system: SYSTEM_PROMPT,
		tools: [SLEEP_TOOL],
		tool_choice: { type: "tool", name: "sleep" },
		messages: [
			{
				role: "user",
				content: `Today's record:\n${JSON.stringify(payload, null, 2)}`
			}
		]
	});

	const toolUse = response.content.find((b) => b.type === "tool_use");
	if (!toolUse || toolUse.type !== "tool_use") {
		throw new Error("Model did not return a tool_use block for sleep().");
	}

	return SleepSchema.parse(toolUse.input);
}
