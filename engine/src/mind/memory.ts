import type { LongTermMemory, MemoryEntry, NoviState } from "../types.js";

const MAX_SHORT_TERM = 200;
const MAX_LONG_TERM = 24;

export function addShortTermMemory(entries: MemoryEntry[], entry: MemoryEntry): MemoryEntry[] {
	const next = [...entries, entry];
	if (next.length > MAX_SHORT_TERM) {
		return next.slice(next.length - MAX_SHORT_TERM);
	}
	return next;
}

export function shortTermMemorySinceLastSleep(state: NoviState): MemoryEntry[] {
	return state.shortTermMemory.filter((m) => m.tick > state.lastSleepAtTick);
}

export function recentMemories(state: NoviState, count: number): MemoryEntry[] {
	return state.shortTermMemory.slice(-count);
}

export function promoteToLongTerm(
	existing: LongTermMemory[],
	newSummaries: { summary: string; summaryDe: string }[],
	createdAtTick: number
): LongTermMemory[] {
	const added: LongTermMemory[] = newSummaries.map(({ summary, summaryDe }) => ({
		summary,
		summaryDe,
		weight: 1,
		createdAtTick
	}));

	let combined = [...existing, ...added];

	if (combined.length > MAX_LONG_TERM) {
		combined = combined.sort((a, b) => b.weight - a.weight).slice(0, MAX_LONG_TERM);
	}

	return combined;
}
