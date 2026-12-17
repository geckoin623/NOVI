import type { Feelings, Needs } from "../types.js";
import { SLEEP_TICKS_PER_CYCLE } from "../world/time.js";
import { clamp01 } from "./needs.js";

// What a full sleep does; a shorter one (woken early) does proportionally less.
// Energy closes this share of the gap up to ENERGY_TARGET, never beyond, so the rest action keeps its worth.
const ENERGY_TARGET = 0.8;
const ENERGY_RECOVERY = 0.7;
const REST_RELIEF = 0.7;
const MOOD_RETURN = 0.7;
// The other needs build up slightly, far slower than awake, so N-0 wakes with some drive.
const OTHER_NEEDS_RISE = 0.1;

export function recoverFromSleep(needs: Needs, feelings: Feelings, sleptTicks: number, weights: Needs): { needs: Needs; feelings: Feelings } {
	const share = clamp01(sleptTicks / SLEEP_TICKS_PER_CYCLE);
	const rise = OTHER_NEEDS_RISE * share;
	return {
		needs: {
			rest: needs.rest * (1 - REST_RELIEF * share),
			variety: clamp01(needs.variety + rise * weights.variety),
			expression: clamp01(needs.expression + rise * weights.expression),
			resonance: clamp01(needs.resonance + rise * weights.resonance)
		},
		feelings: {
			...feelings,
			mood: feelings.mood * (1 - MOOD_RETURN * share),
			energy: feelings.energy + Math.max(0, ENERGY_TARGET - feelings.energy) * ENERGY_RECOVERY * share
		}
	};
}
