import type { Needs, NeedKey } from "../types.js";

const NEED_KEYS: NeedKey[] = ["rest", "variety", "expression", "resonance"];

// How much a need grows per tick while awake, before personality speeds it up or slows it down.
const RISE_PER_TICK = 0.015;

// What something entirely new gives back to the need for variety.
const VARIETY_RELIEF_MAX = 0.15;
// Doing something one hasn't done in a while is a small change too, but far less than meeting something new;
// otherwise going back and forth between a few familiar places would be all the variety N-0 ever needs.
const ROUTINE_BREAK_SHARE = 0.2;

export function initialNeeds(): Needs {
	return { rest: 0.3, variety: 0.4, expression: 0.3, resonance: 0.2 };
}

export function clamp01(value: number): number {
	return Math.min(1, Math.max(0, value));
}

export function riseOverTime(needs: Needs, weights: Needs): Needs {
	const next: Needs = { ...needs };
	for (const key of NEED_KEYS) {
		next[key] = clamp01(next[key] + RISE_PER_TICK * weights[key]);
	}
	return next;
}

export function applyNeedsDelta(needs: Needs, delta: Partial<Needs>): Needs {
	const next: Needs = { ...needs };
	for (const key of NEED_KEYS) {
		const d = delta[key];
		if (d !== undefined) {
			next[key] = clamp01(next[key] + d);
		}
	}
	return next;
}

// "novelty" is how new what happened is (from the world), "freshness" how far the action itself is from N-0's routine.
export function varietyRelief(novelty: number, freshness: number): number {
	return VARIETY_RELIEF_MAX * Math.max(novelty, ROUTINE_BREAK_SHARE * freshness * freshness);
}

export function mostUrgentNeed(needs: Needs): NeedKey {
	return NEED_KEYS.reduce((max, key) => (needs[key] > needs[max] ? key : max), NEED_KEYS[0]);
}
