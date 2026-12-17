import { useEffect, useState, type PointerEvent } from "react";
import { fetchCycle } from "./api";
import { average, findingsOf, NEED_PRESSURE_THRESHOLD } from "./findings";
import { TICKS_PER_CYCLE } from "./time";
import type { CycleEventType, CycleReview } from "./types";

type Lang = "de" | "en";
type Point = CycleReview["points"][number];

const CHART_HEIGHT = 40;
// Resonance first, right below the events that ease it. Needs N-0 no longer has only appear in older cycles.
const NEED_ORDER = ["resonance", "variety", "drift", "expression", "rest"];

// One row each, so every kind of event keeps its place.
const EVENT_ROWS: { types: CycleEventType[]; en: string; de: string }[] = [
	{ types: ["message"], en: "N-0's messages", de: "N-0s Botschaften" },
	{ types: ["taken"], en: "Taken by you", de: "Von dir mitgenommen" },
	{ types: ["sign"], en: "Came upon your sign", de: "Auf dein Zeichen gestoßen" },
	{ types: ["answered", "unanswered"], en: "Calls", de: "Rufe" }
];

const TEXT = {
	en: {
		cycle: "Cycle",
		running: "still running",
		previous: "Previous cycle",
		next: "Next cycle",
		tick: "Tick",
		average: "average",
		hint: "Touch a curve to see a moment. Orange: the need is unmet and weighs on the mood. Dark: asleep or no data.",
		empty: "Nothing recorded for this cycle.",
		tooEarly: "Too early to say what stands out.",
		mood: "Mood",
		energy: "Energy",
		than: "before",
		answered: "answered"
	},
	de: {
		cycle: "Zyklus",
		running: "läuft noch",
		previous: "Zyklus davor",
		next: "Zyklus danach",
		tick: "Tick",
		average: "Schnitt",
		hint: "Tippe auf eine Kurve, um einen Moment zu sehen. Orange: Das Bedürfnis ist ungestillt und drückt auf die Stimmung. Dunkel: Schlaf oder keine Daten.",
		empty: "Zu diesem Zyklus ist nichts aufgezeichnet.",
		tooEarly: "Noch zu früh, um etwas Auffälliges zu erkennen.",
		mood: "Stimmung",
		energy: "Energie",
		than: "davor",
		answered: "beantwortet"
	}
};

const percent = (value: number) => String(Math.round(value * 100));

// Awake stretches: the curve must not run on through sleep.
function stretches(points: Point[]): Point[][] {
	const result: Point[][] = [];
	for (const p of points) {
		const current = result.at(-1);
		if (current && p.tick - current.at(-1)!.tick <= 3) current.push(p);
		else result.push([p]);
	}
	return result;
}

function EventRow({ name, events, hover, lang }: { name: string; events: CycleReview["events"]; hover: Point | null; lang: Lang }) {
	const answered = events.filter((e) => e.type === "answered").length;
	const areCalls = answered > 0 || events.some((e) => e.type === "unanswered");
	return (
		<div className="cycle-chart">
			<div className="cycle-chart-head">
				<span>{name}</span>
				<span>
					<b>{events.length}</b>
					{areCalls && ` (${answered} ${TEXT[lang].answered})`}
				</span>
			</div>
			<div className="cycle-events">
				{events.map((e, i) => (
					<i key={i} className={e.type === "unanswered" ? "cycle-event cycle-event-unanswered" : "cycle-event"} style={{ left: `${((e.tick - 0.5) / TICKS_PER_CYCLE) * 100}%` }} />
				))}
				{hover && <i className="cycle-event-crosshair" style={{ left: `${((hover.tick - 0.5) / TICKS_PER_CYCLE) * 100}%` }} />}
			</div>
		</div>
	);
}

function Chart({
	name,
	points,
	valueOf,
	min,
	previousAverage,
	hover,
	lang
}: {
	name: string;
	points: Point[];
	valueOf: (p: Point) => number;
	min: 0 | -1;
	previousAverage: number | null;
	hover: Point | null;
	lang: Lang;
}) {
	const t = TEXT[lang];
	const y = (value: number) => CHART_HEIGHT - 1 - ((value - min) / (1 - min)) * (CHART_HEIGHT - 2);
	const mean = average(points.map(valueOf));
	const isNeed = min === 0;
	const threshold = y(isNeed ? NEED_PRESSURE_THRESHOLD : 0);
	const runs = stretches(points);

	return (
		<div className="cycle-chart">
			<div className="cycle-chart-head">
				<span>{name}</span>
				<span>
					{hover ? (
						<b>{percent(valueOf(hover))}</b>
					) : (
						<>
							{t.average} <b>{percent(mean)}</b>
							{previousAverage !== null && ` (${t.than} ${percent(previousAverage)})`}
						</>
					)}
				</span>
			</div>
			<svg viewBox={`0 0 ${TICKS_PER_CYCLE} ${CHART_HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={`${name}: ${t.average} ${percent(mean)}`}>
				{runs.map((run) => (
					<rect key={run[0].tick} x={run[0].tick - 1} width={run.at(-1)!.tick - run[0].tick + 1} y={0} height={CHART_HEIGHT} className="cycle-awake" />
				))}
				<line x1={0} x2={TICKS_PER_CYCLE} y1={threshold} y2={threshold} className="cycle-threshold" />
				{runs.map((run) => {
					const xy = (value: (p: Point) => number) => run.map((p) => `${p.tick - 0.5},${y(value(p))}`).join(" ");
					return (
						<g key={run[0].tick}>
							{isNeed && (
								<polygon
									className="cycle-unmet"
									points={`${run[0].tick - 0.5},${threshold} ${xy((p) => Math.max(NEED_PRESSURE_THRESHOLD, valueOf(p)))} ${run.at(-1)!.tick - 0.5},${threshold}`}
								/>
							)}
							<polyline className="cycle-line" points={xy(valueOf)} />
						</g>
					);
				})}
				{hover && <line x1={hover.tick - 0.5} x2={hover.tick - 0.5} y1={0} y2={CHART_HEIGHT} className="cycle-crosshair" />}
			</svg>
		</div>
	);
}

export function CyclePanel({
	currentTick,
	lang,
	needName,
	actionName,
	zoneName
}: {
	currentTick: number;
	lang: Lang;
	needName: (key: string) => string;
	actionName: (action: string) => string;
	zoneName: (zoneId: string) => string;
}) {
	const t = TEXT[lang];
	// null follows the running cycle.
	const [chosen, setChosen] = useState<number | null>(null);
	const [data, setData] = useState<{ review: CycleReview; previous: CycleReview | null } | null>(null);
	const [hoverTick, setHoverTick] = useState<number | null>(null);
	const running = Math.max(1, Math.ceil(currentTick / TICKS_PER_CYCLE));
	const cycle = chosen ?? running;
	// A finished cycle no longer changes.
	const revision = cycle === running ? currentTick : 0;

	useEffect(() => {
		let cancelled = false;
		Promise.all([fetchCycle(cycle), cycle > 1 ? fetchCycle(cycle - 1) : null])
			.then(([review, previous]) => {
				if (!cancelled) setData({ review, previous });
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [cycle, revision]);

	const go = (to: number) => {
		setHoverTick(null);
		setChosen(to >= running ? null : to);
	};

	const review = data?.review;
	const previous = data?.previous ?? null;
	const points = review?.points ?? [];
	const events = review?.events ?? [];
	const needKeys = NEED_ORDER.filter((key) => points.some((p) => p.needs[key] !== undefined) && points.at(-1)?.needs[key] !== undefined);
	const findings = review ? findingsOf(review, previous, lang, needName, actionName) : [];
	const hover = hoverTick === null ? null : points.reduce<Point | null>((best, p) => (best && Math.abs(best.tick - hoverTick) <= Math.abs(p.tick - hoverTick) ? best : p), null);

	const handlePointer = (e: PointerEvent<HTMLDivElement>) => {
		const box = e.currentTarget.getBoundingClientRect();
		setHoverTick(Math.min(TICKS_PER_CYCLE, Math.max(1, Math.ceil(((e.clientX - box.left) / box.width) * TICKS_PER_CYCLE))));
	};

	// A previous average only compares if that cycle knew the need all along.
	const previousAverage = (valueOf: (p: Point) => number | undefined) => {
		const values = previous?.points.map(valueOf) ?? [];
		return values.length > 0 && values.every((v) => v !== undefined) ? average(values) : null;
	};

	const chart = (key: string, name: string, min: 0 | -1, valueOf: (p: Point) => number | undefined) => (
		<Chart
			key={key}
			name={name}
			points={points.filter((p) => valueOf(p) !== undefined)}
			valueOf={(p) => valueOf(p) ?? 0}
			min={min}
			previousAverage={previousAverage(valueOf)}
			hover={hover && valueOf(hover) !== undefined ? hover : null}
			lang={lang}
		/>
	);

	return (
		<div className="cycle-review">
			<nav className="cycle-nav">
				<button onClick={() => go(cycle - 1)} disabled={cycle <= 1} aria-label={t.previous} title={t.previous}>
					‹
				</button>
				<span>
					{t.cycle} {cycle}
					{cycle === running && <small>{t.running}</small>}
				</span>
				<button onClick={() => go(cycle + 1)} disabled={cycle >= running} aria-label={t.next} title={t.next}>
					›
				</button>
			</nav>

			{review && points.length === 0 && <p className="status-message">{t.empty}</p>}
			{points.length > 0 && (
				<>
					<ul className="findings">
						{findings.map((f) => (
							<li key={f.text} className={f.tone === "warn" ? "finding finding-warn" : "finding"}>
								<span aria-hidden="true">{f.tone === "warn" ? "!" : "·"}</span>
								{f.text}
							</li>
						))}
						{findings.length === 0 && <li className="finding">{t.tooEarly}</li>}
					</ul>

					<p className="cycle-moment">{hover ? `${t.tick} ${hover.tick}: ${actionName(hover.action)}, ${zoneName(hover.zoneId)}` : t.hint}</p>

					<div className="cycle-charts" onPointerMove={handlePointer} onPointerDown={handlePointer} onPointerLeave={() => setHoverTick(null)}>
						{EVENT_ROWS.map((row) => ({ name: row[lang], events: events.filter((e) => row.types.includes(e.type)) }))
							.filter((row) => row.events.length > 0)
							.map((row) => (
								<EventRow key={row.name} {...row} hover={hover} lang={lang} />
							))}
						{needKeys.map((key) => chart(key, needName(key), 0, (p) => p.needs[key]))}
						{chart("mood", t.mood, -1, (p) => p.mood)}
						{chart("energy", t.energy, -1, (p) => p.energy)}
					</div>
					<div className="cycle-axis" aria-hidden="true">
						<span>{t.tick} 1</span>
						<span>100</span>
						<span>200</span>
					</div>
				</>
			)}
		</div>
	);
}
