import { existsSync, readFileSync, renameSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { NoviState } from "../types.js";
import { initialNeeds } from "../mind/needs.js";
import { initialFeelings } from "../mind/feelings.js";
import { initialPersonalityTraits } from "../mind/personality.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const STATE_PATH = join(__dirname, "..", "..", "..", "data", "state.json");

export function loadOrCreateState(): NoviState {
	if (existsSync(STATE_PATH)) {
		const raw = readFileSync(STATE_PATH, "utf-8");
		const parsed = JSON.parse(raw) as NoviState;
		if (!parsed.zoneTraces) {
			parsed.zoneTraces = {};
		}
		if (!parsed.messages) {
			parsed.messages = [];
		}
		if (!parsed.pendingAcknowledgements) {
			parsed.pendingAcknowledgements = [];
		}
		if (typeof parsed.messagesWrittenSinceLastSleep !== "number") {
			parsed.messagesWrittenSinceLastSleep = parsed.messages.filter((m) => m.tick > parsed.lastSleepAtTick).length;
		}
		if (typeof parsed.isAsleep !== "boolean") {
			parsed.isAsleep = false;
		}
		if (typeof parsed.sleepUntil === "undefined") {
			parsed.sleepUntil = null;
		}
		if (!parsed.personalityTraits) {
			parsed.personalityTraits = initialPersonalityTraits();
		}
		if (typeof parsed.feelings.boredom !== "number") {
			parsed.feelings.boredom = 0;
		}
		if (Array.isArray(parsed.longTermMemory)) {
			for (const m of parsed.longTermMemory) {
				if (typeof m.timestamp !== "string") {
					m.timestamp = parsed.createdAt;
				}
			}
		}
		return parsed;
	}

	const initial: NoviState = {
		name: "N-0",
		tick: 0,
		createdAt: new Date().toISOString(),
		lastTickAt: null,
		zoneId: "the-drift",
		needs: initialNeeds(),
		feelings: initialFeelings(),
		personalityTraits: initialPersonalityTraits(),
		shortTermMemory: [],
		longTermMemory: [],
		personality: [],
		lastSleepAtTick: 0,
		zoneTraces: {},
		messages: [],
		pendingAcknowledgements: [],
		messagesWrittenSinceLastSleep: 0,
		isAsleep: false,
		sleepUntil: null
	};

	saveState(initial);
	return initial;
}

export function saveState(state: NoviState): void {
	const dir = dirname(STATE_PATH);
	if (!existsSync(dir)) {
		mkdirSync(dir, { recursive: true });
	}
	const tmpPath = `${STATE_PATH}.tmp`;
	writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf-8");
	renameSync(tmpPath, STATE_PATH);
}
