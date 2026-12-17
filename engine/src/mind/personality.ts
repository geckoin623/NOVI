import type { ActionId, PersonalityTraitKey, PersonalityTraits } from "../types.js";

export const PERSONALITY_TRAIT_KEYS: PersonalityTraitKey[] = ["curiosity", "calm", "expressiveness", "sociability"];

// Traits move much slower than needs/feelings: a small nudge toward the trait(s) linked to the
// chosen action, and a slower pull of every trait back toward neutral — so a trait only drifts
// away from 0.5 under a sustained pattern, not a single tick's choice. Both are shares of the distance
// left, so a trait settles at a level that reflects how often it is lived instead of running into its limit.
const NUDGE_PER_TICK = 0.01;
const DECAY_PER_TICK = 0.003;
const NEUTRAL = 0.5;

const ACTION_TRAITS: Partial<Record<ActionId, PersonalityTraitKey[]>> = {
	move: ["curiosity"],
	observe: ["curiosity"],
	rest: ["calm"],
	express: ["expressiveness"],
	shape: ["expressiveness"],
	dissolve: ["calm"],
	message: ["expressiveness", "sociability"],
	signal: ["sociability"]
};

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
