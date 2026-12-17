import type { MemoryEntry } from "../types.js";
import { TICKS_PER_CYCLE } from "../world/time.js";
import { readFeedLog } from "./feedLog.js";

export type CycleEventType = "message" | "taken" | "sign" | "answered" | "unanswered";

// One cycle reduced to what its course can be drawn from. Ticks count within the cycle; those slept through are missing.
export interface CycleReview {
	cycle: number;
	points: { tick: number; action: string; zoneId: string; needs: Record<string, number>; mood: number; energy: number }[];
	events: { tick: number; type: CycleEventType }[];
}

function eventOf(e: MemoryEntry): CycleEventType | null {
	if (e.action === "message-received") return "taken";
	if (e.action === "message") return /^(An attempt|Reaches for)/.test(e.outcome) ? null : "message";
	if (e.action === "signal") return e.outcome.includes("Something came back") ? "answered" : "unanswered";
	return /^Came upon (a trace left earlier|the changed trace again)/.test(e.outcome) ? "sign" : null;
}

export function readCycle(cycle: number): CycleReview {
	const start = (cycle - 1) * TICKS_PER_CYCLE;
	const entries = readFeedLog(start + TICKS_PER_CYCLE + 1, Infinity).entries.filter((e) => e.tick > start);
	const review: CycleReview = { cycle, points: [], events: [] };
	for (const e of entries) {
		const tick = e.tick - start;
		const type = eventOf(e);
		if (type) review.events.push({ tick, type });
		// The very first entries predate the record of needs and feelings.
		if (e.action === "message-received" || !e.needs || !e.feelings) continue;
		review.points.push({ tick, action: e.action, zoneId: e.zoneId, needs: e.needs, mood: e.feelings.mood, energy: e.feelings.energy });
	}
	return review;
}
