import type { Gauge } from "./gauges";

// Like the rings, values below zero fill from the other side.
function MiniGauge({ label, value, color }: Gauge) {
	const percent = Math.round(Math.max(-1, Math.min(1, value)) * 100);
	return (
		<div className="mini-gauge" title={`${label}: ${percent}`}>
			<span>{label}</span>
			<div className="mini-gauge-track" role="img" aria-label={String(percent)}>
				<div style={{ width: `${Math.abs(percent)}%`, marginLeft: percent < 0 ? "auto" : undefined, background: color }} />
			</div>
		</div>
	);
}

export function MiniGauges({ groups }: { groups: Gauge[][] }) {
	return (
		<div className="mini-gauges">
			{groups.map((gauges, i) => (
				<div key={i} className="mini-gauge-row">
					{gauges.map((g) => (
						<MiniGauge {...g} key={g.key} />
					))}
				</div>
			))}
		</div>
	);
}
