import { useSyncExternalStore } from "react";

interface ZonePosition {
	x: number;
	y: number;
}

interface WorldLayout {
	width: number;
	height: number;
	labelSize: number;
	zones: Record<string, ZonePosition>;
}

// The world fills whatever space the screen gives it, so it is arranged differently on wide and tall screens.
const WIDE_LAYOUT: WorldLayout = {
	width: 160,
	height: 90,
	labelSize: 2.2,
	zones: {
		"the-drift": { x: 80, y: 18 },
		"the-signal-field": { x: 126, y: 63 },
		"the-hollow": { x: 34, y: 63 }
	}
};

const TALL_LAYOUT: WorldLayout = {
	width: 100,
	height: 125,
	labelSize: 3.4,
	zones: {
		"the-drift": { x: 50, y: 20 },
		"the-signal-field": { x: 80, y: 92 },
		"the-hollow": { x: 20, y: 92 }
	}
};

const TALL_QUERY = window.matchMedia("(max-aspect-ratio: 1/1)");

function subscribeToTall(onChange: () => void): () => void {
	TALL_QUERY.addEventListener("change", onChange);
	return () => TALL_QUERY.removeEventListener("change", onChange);
}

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
	creations,
	selectedCreationId,
	onSelectCreation
}: {
	zoneId: string;
	mood: number;
	energy: number;
	zoneLabel: (zoneId: string) => string;
	creations: { id: string; zoneId: string; name: string }[];
	selectedCreationId: string | null;
	onSelectCreation: (id: string) => void;
}) {
	const layout = useSyncExternalStore(subscribeToTall, () => TALL_QUERY.matches) ? TALL_LAYOUT : WIDE_LAYOUT;
	const pos = layout.zones[zoneId] ?? { x: layout.width / 2, y: layout.height / 2 };
	const glow = moodColor(mood);
	const glowSize = 26 + Math.max(0, energy) * 34;

	return (
		<div className="world-view">
			<svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="world-svg" preserveAspectRatio="xMidYMid meet">
				{ZONE_ORDER.map((id) => {
					const p = layout.zones[id];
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
							<text x={p.x} y={p.y + 20} fontSize={layout.labelSize} textAnchor="middle" className="world-zone-label">
								{zoneLabel(id)}
							</text>
							{here.map((c, i) => {
								const angle = (i / here.length) * 2 * Math.PI - Math.PI / 2;
								const cx = p.x + Math.cos(angle) * CREATION_RING_RADIUS;
								const cy = p.y + Math.sin(angle) * CREATION_RING_RADIUS;
								return (
									<g
										key={c.id}
										className={c.id === selectedCreationId ? "world-creation world-creation-selected" : "world-creation"}
										role="button"
										tabIndex={0}
										aria-label={c.name}
										onClick={() => onSelectCreation(c.id)}
										onKeyDown={(e) => {
											if (e.key !== "Enter" && e.key !== " ") return;
											e.preventDefault();
											onSelectCreation(c.id);
										}}
									>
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
