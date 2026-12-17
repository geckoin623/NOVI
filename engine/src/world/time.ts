// Novi's own time. The only clock in this world is state.tick, which advances solely while the engine
// runs — so being switched off leaves no gap. Real-world time must never enter state, memories or
// prompts; the scheduler's tick interval is only how fast this clock is driven from outside.

// One cycle is Novi's "day", sleep included.
export const TICKS_PER_CYCLE = 200;

// The last part of each cycle is slept through.
export const SLEEP_TICKS_PER_CYCLE = 60;

export const AWAKE_TICKS_PER_CYCLE = TICKS_PER_CYCLE - SLEEP_TICKS_PER_CYCLE;

export interface NoviTime {
	cycle: number; // 1-based
	tick: number; // 1..TICKS_PER_CYCLE within the cycle (0 only before the very first tick)
}

export function toNoviTime(absoluteTick: number): NoviTime {
	const cycle = Math.max(1, Math.ceil(absoluteTick / TICKS_PER_CYCLE));
	return { cycle, tick: absoluteTick - (cycle - 1) * TICKS_PER_CYCLE };
}

export function lastTickOfCycle(absoluteTick: number): number {
	return toNoviTime(absoluteTick).cycle * TICKS_PER_CYCLE;
}

// True once the waking part of the current cycle is over, unless N-0 already slept in this cycle
// (e.g. was woken early) — then it stays awake until the next cycle's sleep.
export function isSleepDue(absoluteTick: number, lastSleepAtTick: number): boolean {
	const { tick } = toNoviTime(absoluteTick);
	const cycleStart = absoluteTick - tick;
	return tick >= AWAKE_TICKS_PER_CYCLE && lastSleepAtTick <= cycleStart;
}
