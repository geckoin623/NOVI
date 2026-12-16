import type { Needs, NeedKey } from "../types.js";

const NEED_KEYS: NeedKey[] = ["rest", "drift", "expression", "resonance"];

const RISE_PER_TICK = 0.015;

export function initialNeeds(): Needs {
	return { rest: 0.3, drift: 0.4, expression: 0.3, resonance: 0.2 };
}

export function clamp01(value: number): number {
	return Math.min(1, Math.max(0, value));
}

export function riseOverTime(needs: Needs): Needs {
	const next: Needs = { ...needs };
	for (const key of NEED_KEYS) {
		next[key] = clamp01(next[key] + RISE_PER_TICK);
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

export function mostUrgentNeed(needs: Needs): NeedKey {
	return NEED_KEYS.reduce((max, key) => (needs[key] > needs[max] ? key : max), NEED_KEYS[0]);
}
