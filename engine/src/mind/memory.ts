import type { ActionId, LongTermMemory, MemoryEntry, NoviState, PersonalityNote } from "../types.js";
import { MAX_PERSONALITY_NOTES } from "../world/definition.js";

const MAX_SHORT_TERM = 200;
const MAX_LONG_TERM = 24;
const MIN_SAMPLES_FOR_INSIGHT = 3;

// How much boredom one additional repeat of the same action in the same zone adds (caps at 1 after 10 repeats).
const BOREDOM_STEP = 0.1;
// How much of a positive moodDelta boredom can cancel out, at boredom 1 (never fully zeroes the reward).
export const BOREDOM_DAMPEN_MAX = 0.85;

export interface ZoneEffectInsight {
	action: ActionId;
	zoneId: string;
	avgEnergyDelta: number;
	avgMoodDelta: number;
	sampleSize: number;
}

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

// Counts how many times, immediately before now, the same action was resolved in the same zone —
// i.e. how many times in a row (including this one) N-0 has just done the same thing in the same place.
function repetitionStreak(history: MemoryEntry[], action: ActionId, zoneId: string): number {
	let streak = 1;
	for (let i = history.length - 1; i >= 0; i--) {
		const m = history[i];
		if (m.action === action && m.zoneId === zoneId) streak++;
		else break;
	}
	return streak;
}

// Boredom reflects habituation: the first time an action resolves somewhere it's fresh (0), and it
// climbs with every immediate repeat, so routine stops paying off as well as it used to.
export function computeBoredom(history: MemoryEntry[], action: ActionId, zoneId: string): number {
	const repeats = repetitionStreak(history, action, zoneId) - 1;
	return Math.min(1, repeats * BOREDOM_STEP);
}

// Derives what N-0 has empirically noticed about how actions felt in each zone,
// purely from its own remembered history — nothing here is handed to it by the world.
export function learnedZoneEffects(state: NoviState, relevantActions: ActionId[]): ZoneEffectInsight[] {
	const entries = state.shortTermMemory;
	const stats = new Map<string, { energySum: number; moodSum: number; count: number }>();

	for (let i = 1; i < entries.length; i++) {
		const prev = entries[i - 1];
		const curr = entries[i];
		if (!prev.feelings || !curr.feelings) continue;

		const key = `${curr.action}:${curr.zoneId}`;
		const bucket = stats.get(key) ?? { energySum: 0, moodSum: 0, count: 0 };
		bucket.energySum += curr.feelings.energy - prev.feelings.energy;
		bucket.moodSum += curr.moodDelta;
		bucket.count += 1;
		stats.set(key, bucket);
	}

	const insights: ZoneEffectInsight[] = [];
	for (const [key, bucket] of stats) {
		if (bucket.count < MIN_SAMPLES_FOR_INSIGHT) continue;
		const [action, zoneId] = key.split(":") as [ActionId, string];
		if (!relevantActions.includes(action)) continue;
		insights.push({
			action,
			zoneId,
			avgEnergyDelta: Math.round((bucket.energySum / bucket.count) * 1000) / 1000,
			avgMoodDelta: Math.round((bucket.moodSum / bucket.count) * 1000) / 1000,
			sampleSize: bucket.count
		});
	}

	return insights;
}

export function addPersonalityNote(existing: PersonalityNote[], note: { note: string; noteDe: string }, createdAtTick: number): PersonalityNote[] {
	const next = [...existing, { note: note.note, noteDe: note.noteDe, createdAtTick }];
	if (next.length > MAX_PERSONALITY_NOTES) {
		return next.slice(next.length - MAX_PERSONALITY_NOTES);
	}
	return next;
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
		createdAtTick,
		timestamp: new Date().toISOString()
	}));

	let combined = [...existing, ...added];

	if (combined.length > MAX_LONG_TERM) {
		combined = combined.sort((a, b) => b.weight - a.weight).slice(0, MAX_LONG_TERM);
	}

	return combined;
}
