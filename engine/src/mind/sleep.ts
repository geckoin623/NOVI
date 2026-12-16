import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { NoviState, SleepResult } from "../types.js";
import { shortTermMemorySinceLastSleep } from "./memory.js";

const MAX_SUMMARY_LENGTH = 400;

// The model is asked to stay under the limit but sometimes runs over — cutting at the last
// word boundary (instead of a hard character cut) avoids leaving a memory sliced mid-word.
function truncateAtWord(s: string, max: number): string {
	if (s.length <= max) return s;
	const cut = s.slice(0, max);
	const lastSpace = cut.lastIndexOf(" ");
	return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd() + "…";
}

const truncated = z.string().transform((s) => truncateAtWord(s, MAX_SUMMARY_LENGTH));

const SleepSchema = z.object({
	promotedSummaries: z
		.array(z.object({ summary: truncated, summaryDe: truncated }))
		.default([])
		.transform((arr) => arr.slice(0, 5)),
	personalityNote: z.object({ note: truncated, noteDe: truncated }).nullable().default(null)
});

const SYSTEM_PROMPT = `You are the sleep process of N-0, an entity living in Novi.
Review what happened during the day and decide what is actually worth remembering long-term.
Most days are not significant — it is fine to promote zero summaries.
Each day memory includes "ticksSinceWake" — how many ticks had passed since this waking period began when that moment happened. It's there in case a timing pattern matters to you (e.g. something you tend to do right after waking versus later on); it is just one more thing you can notice, not a hint pointing at any particular conclusion.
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
						summary: { type: "string", description: "First-person long-term memory summary, in English. 1-2 sentences, under 400 characters." },
						summaryDe: { type: "string", description: "The same summary, naturally rendered in German. Under 400 characters." }
					},
					required: ["summary", "summaryDe"]
				},
				description: "0-5 long-term memory summaries worth keeping. Empty array if nothing stands out."
			},
			personalityNote: {
				type: ["object", "null"],
				properties: {
					note: { type: "string", description: "A short note on a lasting personality shift, in English. 1-2 sentences, under 400 characters." },
					noteDe: { type: "string", description: "The same note, naturally rendered in German. Under 400 characters." }
				},
				description: "A short note on a lasting personality shift in both languages, or null if nothing has genuinely changed."
			}
		},
		required: ["promotedSummaries", "personalityNote"]
	},
	cache_control: { type: "ephemeral" as const }
};

export async function sleep(client: Anthropic, state: NoviState): Promise<SleepResult> {
	const dayMemories = shortTermMemorySinceLastSleep(state);

	if (dayMemories.length === 0) {
		return { promotedSummaries: [], personalityNote: null };
	}

	// English-only: the model can render its own German summaries/notes, so there's no need to
	// double the size of (what can be a few hundred entries of) today's memories with DE duplicates.
	const payload = {
		existingLongTermMemory: state.longTermMemory.map((m) => m.summary),
		existingPersonality: state.personality.map((p) => p.note),
		dayMemories: dayMemories.map((m) => ({
			action: m.action,
			outcome: m.outcome,
			reason: m.reason,
			moodDelta: m.moodDelta,
			ticksSinceWake: m.tick - state.lastSleepAtTick
		}))
	};

	const response = await client.messages.create({
		model: "claude-haiku-4-5-20251001",
		max_tokens: 1024,
		system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
		tools: [SLEEP_TOOL],
		tool_choice: { type: "tool", name: "sleep" },
		messages: [
			{
				role: "user",
				content: `Today's record:\n${JSON.stringify(payload, null, 2)}`
			}
		]
	});

	console.log(
		`[novi] sleep usage: input=${response.usage.input_tokens} output=${response.usage.output_tokens} cacheRead=${response.usage.cache_read_input_tokens ?? 0} cacheWrite=${response.usage.cache_creation_input_tokens ?? 0}`
	);

	const toolUse = response.content.find((b) => b.type === "tool_use");
	if (!toolUse || toolUse.type !== "tool_use") {
		console.error("[novi] sleep(): model did not return a tool_use block, skipping promotion for this cycle.");
		return { promotedSummaries: [], personalityNote: null };
	}

	const parsed = SleepSchema.safeParse(toolUse.input);
	if (!parsed.success) {
		console.error("[novi] sleep(): malformed tool input, skipping promotion for this cycle.", parsed.error.issues);
		return { promotedSummaries: [], personalityNote: null };
	}
	return parsed.data;
}
