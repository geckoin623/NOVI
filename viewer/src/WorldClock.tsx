import { TICKS_PER_CYCLE, toNoviTime } from "./time";

// Time belongs to the world, not to any single inhabitant.
export function WorldClock({ absoluteTick, labels }: { absoluteTick: number; labels: { cycle: string; tick: string } }) {
	const { cycle, tick } = toNoviTime(absoluteTick);
	return (
		<div className="world-clock">
			<span>
				{labels.cycle} {cycle}
			</span>
			<span>
				{labels.tick} {tick}/{TICKS_PER_CYCLE}
			</span>
			<div className="cycle-track">
				<div className="cycle-fill" style={{ width: `${(tick / TICKS_PER_CYCLE) * 100}%` }} />
			</div>
		</div>
	);
}
