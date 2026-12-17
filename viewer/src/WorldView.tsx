interface ZonePosition {
	x: number;
	y: number;
}

const ZONE_POSITIONS: Record<string, ZonePosition> = {
	"the-drift": { x: 50, y: 16 },
	"the-signal-field": { x: 84, y: 78 },
	"the-hollow": { x: 16, y: 78 }
};

const ZONE_ORDER = ["the-drift", "the-signal-field", "the-hollow"];

// Creations sit on a ring inside their zone, around the spot where N-0 itself appears.
const CREATION_RING_RADIUS = 9.5;

function moodColor(mood: number): string {
	const clamped = Math.max(-1, Math.min(1, mood));
	if (clamped >= 0) {
		const t = clamped;
		const r = Math.round(125 + (56 - 125) * t);
		const g = Math.round(211 + (247 - 211) * t);
		const b = Math.round(252 + (189 - 252) * t);
		return `rgb(${r}, ${g}, ${b})`;
	}
	const t = -clamped;
	const r = Math.round(125 + (124 - 125) * t);
	const g = Math.round(211 + (58 - 211) * t);
	const b = Math.round(252 + (237 - 252) * t);
	return `rgb(${r}, ${g}, ${b})`;
}

export function WorldView({
	zoneId,
	mood,
	energy,
	zoneLabel,
	creations
}: {
	zoneId: string;
	mood: number;
	energy: number;
	zoneLabel: (zoneId: string) => string;
	creations: { id: string; zoneId: string; name: string }[];
}) {
	const pos = ZONE_POSITIONS[zoneId] ?? { x: 50, y: 50 };
	const glow = moodColor(mood);
	const glowSize = 26 + Math.max(0, energy) * 34;

	return (
		<div className="world-view">
			<svg viewBox="0 0 100 110" className="world-svg" preserveAspectRatio="xMidYMid meet">
				{ZONE_ORDER.map((id) => {
					const p = ZONE_POSITIONS[id];
					const active = id === zoneId;
					const here = creations.filter((c) => c.zoneId === id);
					return (
						<g key={id}>
							<circle
								cx={p.x}
								cy={p.y}
								r={active ? 15 : 13}
								className={active ? "world-zone world-zone-active" : "world-zone"}
							/>
							<text x={p.x} y={p.y + 23} textAnchor="middle" className="world-zone-label">
								{zoneLabel(id)}
							</text>
							{here.map((c, i) => {
								const angle = (i / here.length) * 2 * Math.PI - Math.PI / 2;
								const cx = p.x + Math.cos(angle) * CREATION_RING_RADIUS;
								const cy = p.y + Math.sin(angle) * CREATION_RING_RADIUS;
								return (
									<g key={c.id} className="world-creation">
										<title>{c.name}</title>
										<circle cx={cx} cy={cy} r={3} className="world-creation-hit" />
										<circle cx={cx} cy={cy} r={1.3} />
									</g>
								);
							})}
						</g>
					);
				})}

				<circle
					cx={pos.x}
					cy={pos.y}
					r={glowSize / 4}
					className="world-entity-glow"
					style={{ fill: glow, opacity: 0.35 }}
				/>
				<circle cx={pos.x} cy={pos.y} r={4} className="world-entity" style={{ fill: glow }} />
			</svg>
		</div>
	);
}
