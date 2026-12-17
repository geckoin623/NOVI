import type { CycleReview } from "./types";

// Above this level the engine lets an unmet need weigh on N-0's mood.
export const NEED_PRESSURE_THRESHOLD = 0.6;

const MAX_MESSAGES = 3;
const LONG_UNMET_TICKS = 20;
const MESSAGES_GONE_EARLY_TICK = 70;
const NEVER_MATTERED_BELOW = 0.2;
const EXHAUSTED_BELOW = -0.4;
const EXHAUSTED_TICKS = 10;
const NOTICEABLE_CHANGE = 0.15;
// Too little of a cycle says nothing about it yet.
const MIN_POINTS = 30;

export type Finding = { tone: "warn" | "info"; text: string };
type Point = CycleReview["points"][number];

export function average(values: number[]): number {
	return values.length === 0 ? 0 : values.reduce((sum, v) => sum + v, 0) / values.length;
}

function longestStretch(points: Point[], test: (p: Point) => boolean): { from: number; to: number; ticks: number } {
	let best = { from: 0, to: 0, ticks: 0 };
	let current = best;
	for (const p of points) {
		current = test(p) ? { from: current.ticks ? current.from : p.tick, to: p.tick, ticks: current.ticks + 1 } : { from: 0, to: 0, ticks: 0 };
		if (current.ticks > best.ticks) best = current;
	}
	return best;
}

// What stands out in a cycle, in plain sentences: problems first, then what is worth knowing.
export function findingsOf(
	review: CycleReview,
	previous: CycleReview | null,
	lang: "de" | "en",
	needName: (key: string) => string,
	actionName: (action: string) => string
): Finding[] {
	const { points, events } = review;
	const de = lang === "de";
	const findings: Finding[] = [];
	const add = (tone: Finding["tone"], german: string, english: string) => findings.push({ tone, text: de ? german : english });
	if (points.length < MIN_POINTS) return findings;

	for (const key of Object.keys(points.at(-1)!.needs)) {
		const name = needName(key);
		const unmet = longestStretch(points, (p) => p.needs[key] > NEED_PRESSURE_THRESHOLD);
		if (unmet.ticks >= LONG_UNMET_TICKS) {
			add(
				"warn",
				`${name} blieb ${unmet.ticks} Ticks am Stück ungestillt (Tick ${unmet.from} bis ${unmet.to}).`,
				`${name} went unmet for ${unmet.ticks} ticks in a row (tick ${unmet.from} to ${unmet.to}).`
			);
		}
	}

	const exhausted = points.filter((p) => p.energy < EXHAUSTED_BELOW).length;
	if (exhausted >= EXHAUSTED_TICKS) add("warn", `N-0 war ${exhausted} Ticks lang erschöpft.`, `N-0 was exhausted for ${exhausted} ticks.`);

	const messages = events.filter((e) => e.type === "message");
	if (messages.length >= MAX_MESSAGES && messages[MAX_MESSAGES - 1].tick < MESSAGES_GONE_EARLY_TICK) {
		const tick = messages[MAX_MESSAGES - 1].tick;
		add("warn", `Alle ${MAX_MESSAGES} Botschaften waren schon bei Tick ${tick} verbraucht.`, `All ${MAX_MESSAGES} messages were used up by tick ${tick}.`);
	}

	for (const key of Object.keys(points.at(-1)!.needs)) {
		// A need introduced midway says nothing about the cycle as a whole.
		if (points.some((p) => p.needs[key] === undefined)) continue;
		const highest = Math.max(...points.map((p) => p.needs[key]));
		if (highest < NEVER_MATTERED_BELOW) add("info", `${needName(key)} war nie ein Thema, das Bedürfnis blieb fast bei null.`, `${needName(key)} never mattered; the need stayed close to zero.`);
	}

	if (previous && previous.points.length >= MIN_POINTS) {
		const moodChange = average(points.map((p) => p.mood)) - average(previous.points.map((p) => p.mood));
		if (Math.abs(moodChange) >= NOTICEABLE_CHANGE) {
			add("info", `Die Stimmung war im Schnitt ${moodChange > 0 ? "besser" : "schlechter"} als im Zyklus davor.`, `Mood was ${moodChange > 0 ? "better" : "worse"} on average than in the cycle before.`);
		}
	}

	const answered = events.filter((e) => e.type === "answered").length;
	const calls = answered + events.filter((e) => e.type === "unanswered").length;
	if (calls > 0) add("info", `N-0 hat ${calls}-mal gerufen und ${answered === 0 ? "nie" : `${answered}-mal`} eine Antwort bekommen.`, `N-0 called ${calls}× and got an answer ${answered}×.`);

	const counts = new Map<string, number>();
	for (const p of points) counts.set(p.action, (counts.get(p.action) ?? 0) + 1);
	const top = [...counts]
		.sort((a, b) => b[1] - a[1])
		.slice(0, 2)
		.map(([action, n]) => `${actionName(action)} (${Math.round((n / points.length) * 100)} %)`);
	add("info", `Am häufigsten: ${top.join(" und ")}.`, `Most often: ${top.join(" and ")}.`);

	return findings;
}
