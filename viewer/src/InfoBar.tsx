import type { ReactNode } from "react";
import type { Gauge } from "./gauges";

// Fills clockwise from the top; values below zero fill the other way round.
function Ring({ label, value, color }: Gauge) {
	const percent = Math.round(Math.max(-1, Math.min(1, value)) * 100);
	return (
		<div className="ring">
			<svg viewBox="0 0 48 48" aria-hidden="true">
				<circle cx="24" cy="24" r="20" className="ring-track" />
				<circle
					cx="24"
					cy="24"
					r="20"
					pathLength={100}
					className="ring-fill"
					style={{ stroke: color, strokeDasharray: `${Math.abs(percent)} 100` }}
					transform={percent < 0 ? "translate(48 0) scale(-1 1) rotate(-90 24 24)" : "rotate(-90 24 24)"}
				/>
			</svg>
			<span className="ring-value">{percent}</span>
			<span className="ring-label">{label}</span>
		</div>
	);
}

function RingGroup({ title, gauges, className }: { title: string; gauges: Gauge[]; className: string }) {
	return (
		<section className={`ring-group ${className}`}>
			<h2>{title}</h2>
			<div className="ring-row">
				{gauges.map((g) => (
					<Ring {...g} key={g.key} />
				))}
			</div>
		</section>
	);
}

export function InfoBar({
	name,
	status,
	timeLabel,
	cycleProgress,
	feelingsTitle,
	feelings,
	needsTitle,
	needs
}: {
	name: string;
	status: ReactNode;
	timeLabel: string;
	cycleProgress: number;
	feelingsTitle: string;
	feelings: Gauge[];
	needsTitle: string;
	needs: Gauge[];
}) {
	return (
		<header className="info-bar">
			<RingGroup title={feelingsTitle} gauges={feelings} className="info-bar-feelings" />
			<div className="info-bar-center">
				<h1>{name}</h1>
				<div className="info-bar-status">{status}</div>
				<div className="cycle-track">
					<div className="cycle-fill" style={{ width: `${cycleProgress * 100}%` }} />
				</div>
				<p className="subtitle">{timeLabel}</p>
			</div>
			<RingGroup title={needsTitle} gauges={needs} className="info-bar-needs" />
		</header>
	);
}
