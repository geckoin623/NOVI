import { existsSync, readFileSync, renameSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { NoviState } from "../types.js";
import { initialNeeds } from "../mind/needs.js";
import { initialFeelings } from "../mind/feelings.js";
import { initialPersonalityTraits } from "../mind/personality.js";
import { lastTickOfCycle } from "../world/time.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
// Fields from before Novi had its own time: they held real-world timestamps and are dropped on load.
type LegacyTimeFields = { createdAt?: unknown; lastTickAt?: unknown; sleepUntil?: unknown };

function dropRealWorldTime(state: NoviState & LegacyTimeFields): void {
	delete state.createdAt;
	delete state.lastTickAt;
	delete state.sleepUntil;
	for (const entry of [...state.shortTermMemory, ...state.longTermMemory, ...state.messages] as { timestamp?: unknown }[]) {
		delete entry.timestamp;
	}
}

// Boredom used to be a feeling beside a need to drift; both became the need for variety.
// Past moments in memory keep what was true then.
function replaceBoredomWithVariety(state: NoviState): void {
	const feelings = state.feelings as NoviState["feelings"] & { boredom?: number };
	if (typeof state.needs.variety !== "number") {
		const { rest, expression, resonance } = state.needs;
		state.needs = { rest, variety: feelings.boredom ?? initialNeeds().variety, expression, resonance };
	}
	delete feelings.boredom;
	for (const samples of Object.values(state.experience ?? {})) {
		for (const { needsDelta } of samples) delete (needsDelta as { drift?: unknown }).drift;
	}
}

const STATE_PATH = join(__dirname, "..", "..", "..", "data", "state.json");

export function loadOrCreateState(): NoviState {
	if (existsSync(STATE_PATH)) {
		const raw = readFileSync(STATE_PATH, "utf-8");
		const parsed = JSON.parse(raw) as NoviState;
		if (!parsed.creations) {
			parsed.creations = [];
		}
		// Creations from before the world changed them on its own start out tended, so none fades for a past that had no such rule.
		for (const c of parsed.creations) c.vitality ??= 1;
		parsed.fadedAway ??= [];
		// Nameless traces from before N-0 could make things that last.
		delete (parsed as { zoneTraces?: unknown }).zoneTraces;
		if (!parsed.messages) {
			parsed.messages = [];
		}
		if (!parsed.pendingAcknowledgements) {
			parsed.pendingAcknowledgements = [];
		}
		if (typeof parsed.messagesWrittenSinceLastSleep !== "number") {
			parsed.messagesWrittenSinceLastSleep = parsed.messages.filter((m) => m.tick > parsed.lastSleepAtTick).length;
		}
		parsed.lastSignAtTick ??= null;
		if (parsed.lastCallAtTick === undefined) {
			parsed.lastCallAtTick = parsed.shortTermMemory.filter((m) => m.action === "signal").at(-1)?.tick ?? null;
			// What N-0 learned about calling is from a time when it hardly ever worked; it gets to find out anew.
			for (const key of Object.keys(parsed.experience ?? {})) {
				if (key.startsWith("signal:")) delete parsed.experience[key];
			}
		}
		if (typeof parsed.isAsleep !== "boolean") {
			parsed.isAsleep = false;
		}
		if (typeof parsed.sleepUntilTick !== "number") {
			parsed.sleepUntilTick = parsed.isAsleep ? lastTickOfCycle(parsed.tick) : null;
		}
		if (!parsed.personalityTraits) {
			parsed.personalityTraits = initialPersonalityTraits();
		}
		replaceBoredomWithVariety(parsed);
		dropRealWorldTime(parsed);
		return parsed;
	}

	const initial: NoviState = {
		name: "N-0",
		tick: 0,
		zoneId: "the-drift",
		needs: initialNeeds(),
		feelings: initialFeelings(),
		personalityTraits: initialPersonalityTraits(),
		shortTermMemory: [],
		experience: {},
		longTermMemory: [],
		personality: [],
		lastSleepAtTick: 0,
		creations: [],
		fadedAway: [],
		messages: [],
		pendingAcknowledgements: [],
		messagesWrittenSinceLastSleep: 0,
		lastSignAtTick: null,
		lastCallAtTick: null,
		isAsleep: false,
		sleepUntilTick: null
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
