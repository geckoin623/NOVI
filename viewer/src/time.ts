// Mirrors engine/src/world/time.ts — Novi's time is counted in cycles and ticks, never in real time.
export const TICKS_PER_CYCLE = 200;

export function toNoviTime(absoluteTick: number): { cycle: number; tick: number } {
	const cycle = Math.max(1, Math.ceil(absoluteTick / TICKS_PER_CYCLE));
	return { cycle, tick: absoluteTick - (cycle - 1) * TICKS_PER_CYCLE };
}
