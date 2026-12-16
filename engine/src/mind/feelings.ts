import type { Feelings } from "../types.js";

// Setbacks are felt more strongly than wins, mirroring loss aversion.
const SETBACK_WEIGHT = 1.6;

function clampSigned(value: number): number {
	return Math.min(1, Math.max(-1, value));
}

export function initialFeelings(): Feelings {
	return { mood: 0, energy: 0.5 };
}

export function applyMoodDelta(feelings: Feelings, moodDelta: number): Feelings {
	const weighted = moodDelta < 0 ? moodDelta * SETBACK_WEIGHT : moodDelta;
	return { ...feelings, mood: clampSigned(feelings.mood + weighted) };
}

export function applyEnergyDelta(feelings: Feelings, energyDelta: number): Feelings {
	return { ...feelings, energy: clampSigned(feelings.energy + energyDelta) };
}

export function applyFeelingsDelta(feelings: Feelings, moodDelta: number, energyDelta: number): Feelings {
	return applyEnergyDelta(applyMoodDelta(feelings, moodDelta), energyDelta);
}
