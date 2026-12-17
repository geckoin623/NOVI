import type { Feelings, Needs } from "../types.js";

// Setbacks are felt more strongly than wins, mirroring loss aversion.
const SETBACK_WEIGHT = 1.6;

// Mood is a passing state, not a score: each tick it loses this share of its distance to neutral.
const MOOD_RETURN_PER_TICK = 0.04;

// A need only starts to hurt above this level, and hurts most at 1.
const NEED_PRESSURE_THRESHOLD = 0.6;
const NEED_PRESSURE_MAX = 0.012;

// Same for exhaustion, below this energy and worst at -1.
const EXHAUSTION_THRESHOLD = -0.4;
const EXHAUSTION_PRESSURE_MAX = 0.012;

function clampSigned(value: number): number {
	return Math.min(1, Math.max(-1, value));
}

export function initialFeelings(): Feelings {
	return { mood: 0, energy: 0.5, boredom: 0 };
}

// What time alone does to mood, whatever N-0 chooses: highs and lows fade, unmet needs and exhaustion weigh on it.
// Pressure is capped well below what one fitting action gives back, so a low is always recoverable.
export function settleMood(feelings: Feelings, needs: Needs): Feelings {
	let pressure = 0;
	for (const level of Object.values(needs)) {
		pressure += (Math.max(0, level - NEED_PRESSURE_THRESHOLD) / (1 - NEED_PRESSURE_THRESHOLD)) * NEED_PRESSURE_MAX;
	}
	pressure += (Math.max(0, EXHAUSTION_THRESHOLD - feelings.energy) / (1 + EXHAUSTION_THRESHOLD)) * EXHAUSTION_PRESSURE_MAX;
	return { ...feelings, mood: clampSigned(feelings.mood * (1 - MOOD_RETURN_PER_TICK) - pressure) };
}

export function applyMoodDelta(feelings: Feelings, moodDelta: number): Feelings {
	let weighted = moodDelta < 0 ? moodDelta * SETBACK_WEIGHT : moodDelta;
	if (weighted > 0 && feelings.energy < 0) {
		// Exhaustion dulls how much good news can lift the mood.
		const fatigue = Math.min(1, -feelings.energy);
		weighted *= 1 - fatigue * 0.6;
	}
	return { ...feelings, mood: clampSigned(feelings.mood + weighted) };
}

export function applyEnergyDelta(feelings: Feelings, energyDelta: number): Feelings {
	return { ...feelings, energy: clampSigned(feelings.energy + energyDelta) };
}

export function applyFeelingsDelta(feelings: Feelings, moodDelta: number, energyDelta: number): Feelings {
	return applyEnergyDelta(applyMoodDelta(feelings, moodDelta), energyDelta);
}
