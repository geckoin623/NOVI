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

// The absolute tick at which N-0 next falls asleep (never in the past): the end of the current cycle's
// waking part, unless it already slept in this cycle (e.g. was woken early) — then the next cycle's.
export function nextSleepTick(absoluteTick: number, lastSleepAtTick: number): number {
	const cycleStart = absoluteTick - toNoviTime(absoluteTick).tick;
	const alreadySlept = lastSleepAtTick > cycleStart;
	const sleepTick = cycleStart + (alreadySlept ? TICKS_PER_CYCLE : 0) + AWAKE_TICKS_PER_CYCLE;
	return Math.max(absoluteTick, sleepTick);
}

export function isSleepDue(absoluteTick: number, lastSleepAtTick: number): boolean {
	return nextSleepTick(absoluteTick, lastSleepAtTick) === absoluteTick;
}
