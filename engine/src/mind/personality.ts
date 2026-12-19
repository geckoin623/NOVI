import type { ActionId, NeedKey, Needs, PersonalityTraitKey, PersonalityTraits } from "../types.js";

export const PERSONALITY_TRAIT_KEYS: PersonalityTraitKey[] = ["curiosity", "calm", "expressiveness", "sociability"];

// Traits move much slower than needs/feelings: a small nudge toward the trait(s) linked to the
// chosen action, and a slower pull of every trait back toward neutral — so a trait only drifts
// away from 0.5 under a sustained pattern, not a single tick's choice. Both are shares of the distance
// left, so a trait settles at a level that reflects how often it is lived instead of running into its limit.
const NUDGE_PER_TICK = 0.01;
const DECAY_PER_TICK = 0.003;
const NEUTRAL = 0.5;

const ACTION_TRAITS: Partial<Record<ActionId, PersonalityTraitKey[]>> = {
	// Going somewhere is only getting there; attending to what is there is what curiosity lives on.
	move: [],
	observe: ["curiosity"],
	rest: ["calm"],
	express: ["expressiveness"],
	shape: ["expressiveness"],
	dissolve: ["calm"],
	message: ["expressiveness", "sociability"],
	signal: ["sociability"]
};

// Each trait makes one need grow faster.
const NEED_TRAITS: Record<NeedKey, PersonalityTraitKey> = {
	rest: "calm",
	variety: "curiosity",
	expression: "expressiveness",
	resonance: "sociability"
};
// Living out a trait strengthens it, which strengthens its need in turn; the limits keep that from running away.
const MIN_NEED_WEIGHT = 0.7;
const MAX_NEED_WEIGHT = 1.3;

export function initialPersonalityTraits(): PersonalityTraits {
	return { curiosity: NEUTRAL, calm: NEUTRAL, expressiveness: NEUTRAL, sociability: NEUTRAL };
}

export function updatePersonalityTraits(traits: PersonalityTraits, action: ActionId): PersonalityTraits {
	const next = { ...traits };
	for (const key of PERSONALITY_TRAIT_KEYS) {
		next[key] += (NEUTRAL - next[key]) * DECAY_PER_TICK;
	}
	for (const key of ACTION_TRAITS[action] ?? []) {
		next[key] += (1 - next[key]) * NUDGE_PER_TICK;
	}
	return next;
}

// How fast each need grows for this personality. Measured against the average of all traits, so
// personality shifts N-0's drive between needs instead of making it needier as a whole.
export function needWeights(traits: PersonalityTraits): Needs {
	const average = PERSONALITY_TRAIT_KEYS.reduce((sum, key) => sum + traits[key], 0) / PERSONALITY_TRAIT_KEYS.length;
	const weight = (need: NeedKey) => Math.min(MAX_NEED_WEIGHT, Math.max(MIN_NEED_WEIGHT, 1 + traits[NEED_TRAITS[need]] - average));
	return { rest: weight("rest"), variety: weight("variety"), expression: weight("expression"), resonance: weight("resonance") };
}
