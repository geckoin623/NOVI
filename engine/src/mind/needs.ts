import type { Needs, NeedKey } from "../types.js";

const NEED_KEYS: NeedKey[] = ["rest", "variety", "expression", "resonance"];

// How much a need grows per tick while awake, before personality speeds it up or slows it down.
const RISE_PER_TICK = 0.015;

// What something entirely fresh gives back to the need for variety.
const VARIETY_RELIEF_MAX = 0.15;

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

export function varietyRelief(freshness: number): number {
	return VARIETY_RELIEF_MAX * freshness;
}

export function mostUrgentNeed(needs: Needs): NeedKey {
	return NEED_KEYS.reduce((max, key) => (needs[key] > needs[max] ? key : max), NEED_KEYS[0]);
}
