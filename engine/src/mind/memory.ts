import type { ActionId, Experience, ExperienceSample, LongTermMemory, MemoryEntry, NeedKey, NoviState, PersonalityNote } from "../types.js";
import { MAX_PERSONALITY_NOTES } from "../world/definition.js";

const MAX_SHORT_TERM = 200;
const MAX_LONG_TERM = 24;
const MIN_SAMPLES_FOR_INSIGHT = 3;
const MAX_SAMPLES_PER_EXPERIENCE = 10;
// Needs creep up every tick anyway; a smaller average change than this isn't noticeable as an effect.
const MIN_NOTICEABLE_NEED_CHANGE = 0.04;

// How many recent actions boredom looks back on, so alternating between two habits can't reset it.
const BOREDOM_WINDOW = 15;
// Sum of squared shares of each action+zone in that window: five different things evenly vs. roughly one and a half.
const VARIED_CONCENTRATION = 0.2;
const MONOTONOUS_CONCENTRATION = 0.6;
// How much of a positive moodDelta familiarity can cancel out (never fully zeroes the reward).
const FAMILIARITY_DAMPEN_MAX = 0.85;

export interface ZoneEffectInsight {
	action: ActionId;
	zoneId: string;
	avgEnergyDelta: number | null;
	avgMoodDelta: number | null;
	avgNeedChange: Partial<Record<NeedKey, number>>; // only needs that noticeably moved; negative = eased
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

// The last things N-0 did, including the one just resolved.
function recentPattern(history: MemoryEntry[], action: ActionId, zoneId: string): string[] {
	const past = history.filter((m) => m.action !== "message-received").slice(-(BOREDOM_WINDOW - 1));
	return [...past.map((m) => `${m.action}:${m.zoneId}`), `${action}:${zoneId}`];
}

// How monotonous the recent past was as a whole: 1 when it was all the same, still high when
// alternating between just two things, 0 once it is spread over about five.
export function computeBoredom(history: MemoryEntry[], action: ActionId, zoneId: string): number {
	const counts = new Map<string, number>();
	for (const key of recentPattern(history, action, zoneId)) counts.set(key, (counts.get(key) ?? 0) + 1);

	let concentration = 0;
	for (const count of counts.values()) concentration += (count / BOREDOM_WINDOW) ** 2;
	return Math.min(1, Math.max(0, (concentration - VARIED_CONCENTRATION) / (MONOTONOUS_CONCENTRATION - VARIED_CONCENTRATION)));
}

// How much of its reward an action keeps: full when it's fresh, less the more it filled the recent
// past — so breaking out of a routine feels good right away, even while boredom is still high.
export function noveltyFactor(history: MemoryEntry[], action: ActionId, zoneId: string): number {
	const key = `${action}:${zoneId}`;
	const repeats = recentPattern(history, action, zoneId).filter((k) => k === key).length - 1;
	const familiarity = Math.min(1, repeats / (BOREDOM_WINDOW / 2));
	return 1 - familiarity * FAMILIARITY_DAMPEN_MAX;
}

function visibleChange(before: number, after: number, min: number, max: number): number | null {
	const change = after - before;
	if ((after <= min && change <= 0) || (after >= max && change >= 0)) return null;
	return change;
}

type Condition = Pick<NoviState, "needs" | "feelings">;

// Keeps the latest few samples per action and zone, however long ago they were: N-0 doesn't forget
// what a place it left was like, yet notices when something stops working the way it used to.
export function addExperience(
	experience: Experience,
	action: ActionId,
	zoneId: string,
	before: Condition,
	after: Condition,
	moodDelta: number
): Experience {
	const key = `${action}:${zoneId}`;
	const needsDelta: ExperienceSample["needsDelta"] = { ...after.needs };
	for (const need of Object.keys(after.needs) as NeedKey[]) needsDelta[need] = visibleChange(before.needs[need], after.needs[need], 0, 1);
	const energyDelta = visibleChange(before.feelings.energy, after.feelings.energy, -1, 1);
	const sample: ExperienceSample = { energyDelta, moodDelta, needsDelta };
	return { ...experience, [key]: [...(experience[key] ?? []), sample].slice(-MAX_SAMPLES_PER_EXPERIENCE) };
}

// Rebuilds experience from the archive for a state that predates it. Entries from before needs and
// feelings were recorded, or from failed attempts, say nothing about an action's effect.
export function experienceFromHistory(entries: MemoryEntry[]): Experience {
	const isComplete = (e: MemoryEntry) =>
		e.feelings !== undefined && e.needs !== undefined && typeof e.needs.expression === "number";
	const failed = /^(Reaches for|An attempt|The attempted|Nothing happens)/;

	let experience: Experience = {};
	for (let i = 1; i < entries.length; i++) {
		const prev = entries[i - 1];
		const curr = entries[i];
		if (curr.action === "message-received" || failed.test(curr.outcome) || !isComplete(prev) || !isComplete(curr)) continue;
		experience = addExperience(experience, curr.action, curr.zoneId, prev, curr, curr.moodDelta);
	}
	return experience;
}

function average(values: (number | null)[], decimals: number): number | null {
	const known = values.filter((v) => v !== null);
	if (known.length === 0) return null;
	const factor = 10 ** decimals;
	return Math.round((known.reduce((sum, v) => sum + v, 0) / known.length) * factor) / factor;
}

// Derives what N-0 has empirically noticed about how actions felt in each zone,
// purely from its own experience — nothing here is handed to it by the world.
export function learnedZoneEffects(state: NoviState, relevantActions: ActionId[]): ZoneEffectInsight[] {
	const insights: ZoneEffectInsight[] = [];
	for (const [key, samples] of Object.entries(state.experience)) {
		const [action, zoneId] = key.split(":") as [ActionId, string];
		if (samples.length < MIN_SAMPLES_FOR_INSIGHT || !relevantActions.includes(action)) continue;

		const avgNeedChange: Partial<Record<NeedKey, number>> = {};
		for (const need of Object.keys(state.needs) as NeedKey[]) {
			const avg = average(samples.map((s) => s.needsDelta[need]), 2);
			if (avg !== null && Math.abs(avg) >= MIN_NOTICEABLE_NEED_CHANGE) avgNeedChange[need] = avg;
		}
		insights.push({
			action,
			zoneId,
			avgEnergyDelta: average(samples.map((s) => s.energyDelta), 3),
			avgMoodDelta: average(samples.map((s) => s.moodDelta), 3),
			avgNeedChange,
			sampleSize: samples.length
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
		createdAtTick
	}));

	let combined = [...existing, ...added];

	if (combined.length > MAX_LONG_TERM) {
		combined = combined.sort((a, b) => b.weight - a.weight).slice(0, MAX_LONG_TERM);
	}

	return combined;
}
