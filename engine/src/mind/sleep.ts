import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { NoviState, SleepResult } from "../types.js";
import { shortTermMemorySinceLastSleep } from "./memory.js";

const SleepSchema = z.object({
	promotedSummaries: z
		.array(z.object({ summary: z.string().max(200), summaryDe: z.string().max(200) }))
		.max(5),
	personalityNote: z.object({ note: z.string().max(200), noteDe: z.string().max(200) }).nullable()
});

const SYSTEM_PROMPT = `You are the sleep process of N-0, an entity living in Novi.
Review what happened during the day and decide what is actually worth remembering long-term.
Most days are not significant — it is fine to promote zero summaries.
Only add a personality note if a genuine, lasting pattern in behavior or preference has emerged; otherwise return null.
A human observer who speaks both English and German reads these, so every summary and note is given in both languages: the English version, and a natural (not stiff/literal) German rendering of the same thought.
Respond only by calling the sleep tool.`;

const SLEEP_TOOL = {
	name: "sleep",
	description: "Record what from today should be kept long-term.",
	input_schema: {
		type: "object" as const,
		properties: {
			promotedSummaries: {
				type: "array",
				items: {
					type: "object",
					properties: {
						summary: { type: "string", description: "Short, first-person long-term memory summary, in English." },
						summaryDe: { type: "string", description: "The same summary, naturally rendered in German." }
					},
					required: ["summary", "summaryDe"]
				},
				description: "0-5 long-term memory summaries worth keeping. Empty array if nothing stands out."
			},
			personalityNote: {
				type: ["object", "null"],
				properties: {
					note: { type: "string", description: "A short note on a lasting personality shift, in English." },
					noteDe: { type: "string", description: "The same note, naturally rendered in German." }
				},
				description: "A short note on a lasting personality shift in both languages, or null if nothing has genuinely changed."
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
		existingLongTermMemory: state.longTermMemory.map((m) => ({ summary: m.summary, summaryDe: m.summaryDe })),
		existingPersonality: state.personality.map((p) => ({ note: p.note, noteDe: p.noteDe })),
		dayMemories: dayMemories.map((m) => ({ action: m.action, outcome: m.outcome, outcomeDe: m.outcomeDe, reason: m.reason, reasonDe: m.reasonDe, moodDelta: m.moodDelta }))
	};

	const response = await client.messages.create({
		model: "claude-haiku-4-5-20251001",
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

	console.log(`[novi] sleep usage: input=${response.usage.input_tokens} output=${response.usage.output_tokens}`);

	const toolUse = response.content.find((b) => b.type === "tool_use");
	if (!toolUse || toolUse.type !== "tool_use") {
		throw new Error("Model did not return a tool_use block for sleep().");
	}

	return SleepSchema.parse(toolUse.input);
}
