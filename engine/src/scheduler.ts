import Anthropic from "@anthropic-ai/sdk";
import type { MemoryEntry, NoviState } from "./types.js";
import { resolveAction } from "./world/engine.js";
import { riseOverTime, applyNeedsDelta } from "./mind/needs.js";
import { applyFeelingsDelta } from "./mind/feelings.js";
import { updatePersonalityTraits } from "./mind/personality.js";
import { addPersonalityNote, addShortTermMemory, promoteToLongTerm } from "./mind/memory.js";
import { decide } from "./mind/decide.js";
import { sleep as dream } from "./mind/sleep.js";
import { saveState } from "./persistence/store.js";
import { appendFeedLog } from "./persistence/feedLog.js";

export interface SchedulerOptions {
	tickIntervalSeconds: number;
	ticksPerSleep: number;
	sleepDurationMinutes: number;
	client: Anthropic;
}

export interface SchedulerController {
	getTickIntervalSeconds: () => number;
	setTickIntervalSeconds: (seconds: number) => void;
	getSleepDurationMinutes: () => number;
	setSleepDurationMinutes: (minutes: number) => void;
	wakeNow: () => void;
}

export const MIN_TICK_INTERVAL_SECONDS = 5;
export const MAX_TICK_INTERVAL_SECONDS = 600;
export const MIN_SLEEP_DURATION_MINUTES = 1;
export const MAX_SLEEP_DURATION_MINUTES = 240;

export function startScheduler(state: NoviState, options: SchedulerOptions): SchedulerController {
	const { ticksPerSleep, client } = options;
	let tickIntervalSeconds = options.tickIntervalSeconds;
	let sleepDurationMinutes = options.sleepDurationMinutes;
	let timer: NodeJS.Timeout;

	const tick = async () => {
		if (state.isAsleep) {
			if (state.sleepUntil && Date.now() < new Date(state.sleepUntil).getTime()) {
				return;
			}
			state.isAsleep = false;
			state.sleepUntil = null;
			saveState(state);
			console.log("[novi] woke up from sleep.");
		}

		try {
			await runTick(state, client, ticksPerSleep, () => sleepDurationMinutes);
		} catch (err) {
			console.error("[novi] tick failed:", err);
		}
	};

	const scheduleTimer = () => {
		timer = setInterval(tick, tickIntervalSeconds * 1000);
	};

	void tick();
	scheduleTimer();

	return {
		getTickIntervalSeconds: () => tickIntervalSeconds,
		setTickIntervalSeconds: (seconds: number) => {
			const clamped = Math.min(MAX_TICK_INTERVAL_SECONDS, Math.max(MIN_TICK_INTERVAL_SECONDS, seconds));
			if (clamped === tickIntervalSeconds) return;
			tickIntervalSeconds = clamped;
			clearInterval(timer);
			scheduleTimer();
		},
		getSleepDurationMinutes: () => sleepDurationMinutes,
		setSleepDurationMinutes: (minutes: number) => {
			sleepDurationMinutes = Math.min(MAX_SLEEP_DURATION_MINUTES, Math.max(MIN_SLEEP_DURATION_MINUTES, minutes));
		},
		wakeNow: () => {
			if (!state.isAsleep) return;
			state.isAsleep = false;
			state.sleepUntil = null;
			saveState(state);
			console.log("[novi] woken up manually.");
			void tick();
		}
	};
}

async function runTick(state: NoviState, client: Anthropic, ticksPerSleep: number, getSleepDurationMinutes: () => number): Promise<void> {
	// A message deleted since the last tick is turned into a real memory now, so N-0 experiences
	// its disappearance as something that happened to it rather than silently losing it.
	// Each gets its own tick so it never shares a number with this cycle's main decision below
	// (shared tick numbers made the feed's pagination cursor ambiguous and entries looked duplicated).
	for (const ack of state.pendingAcknowledgements) {
		state.tick += 1;
		const ackEntry: MemoryEntry = {
			tick: state.tick,
			timestamp: new Date().toISOString(),
			zoneId: state.zoneId,
			action: "message-received",
			target: null,
			reason: ack.text,
			reasonDe: ack.textDe,
			outcome: "The message that was left behind is gone from where it was placed. Something out there took it.",
			outcomeDe: "Die hinterlassene Botschaft ist von dort verschwunden, wo sie lag. Etwas da draußen hat sie aufgenommen.",
			moodDelta: 0.2,
			needs: applyNeedsDelta(state.needs, { resonance: -0.3 }),
			feelings: applyFeelingsDelta(state.feelings, 0.2, 0)
		};
		state.needs = ackEntry.needs;
		state.feelings = ackEntry.feelings;
		state.shortTermMemory = addShortTermMemory(state.shortTermMemory, ackEntry);
		appendFeedLog(ackEntry);
	}
	state.pendingAcknowledgements = [];

	state.tick += 1;

	// Feel: needs drift upward with time passing (Sense is implicit in the payload decide() builds).
	state.needs = riseOverTime(state.needs);

	// Decide
	const decision = await decide(client, state);

	// World resolves the action (world controls what actually happens)
	const resolved = resolveAction(state, decision.action, decision.target);

	// Apply consequences
	state.needs = applyNeedsDelta(state.needs, resolved.needsDelta);
	state.feelings = applyFeelingsDelta(state.feelings, resolved.moodDelta, resolved.energyDelta);
	state.zoneId = resolved.newZoneId;
	state.zoneTraces = resolved.nextZoneTraces;
	state.personalityTraits = updatePersonalityTraits(state.personalityTraits, decision.action);

	// Speak: the model's reason + the world's outcome become one memory entry
	const entry: MemoryEntry = {
		tick: state.tick,
		timestamp: new Date().toISOString(),
		zoneId: state.zoneId,
		action: decision.action,
		target: decision.target,
		reason: decision.reason,
		reasonDe: decision.reasonDe,
		outcome: resolved.outcome,
		outcomeDe: resolved.outcomeDe,
		moodDelta: resolved.moodDelta,
		needs: state.needs,
		feelings: state.feelings
	};
	state.shortTermMemory = addShortTermMemory(state.shortTermMemory, entry);
	state.lastTickAt = entry.timestamp;
	appendFeedLog(entry);

	if (decision.action === "message" && resolved.valid) {
		state.messages = [
			...state.messages,
			{ id: String(state.tick), tick: state.tick, timestamp: entry.timestamp, text: decision.reason, textDe: decision.reasonDe }
		];
		state.messagesWrittenSinceLastSleep += 1;
	}

	console.log(`[novi] tick ${state.tick} @ ${state.zoneId} :: ${decision.action}${decision.target ? ` -> ${decision.target}` : ""} :: "${decision.reason}"`);

	// Sleep: once per configured number of ticks
	if (state.tick - state.lastSleepAtTick >= ticksPerSleep) {
		console.log("[novi] sleeping...");
		const sleepResult = await dream(client, state);
		state.longTermMemory = promoteToLongTerm(state.longTermMemory, sleepResult.promotedSummaries, state.tick);
		if (sleepResult.personalityNote) {
			state.personality = addPersonalityNote(state.personality, sleepResult.personalityNote, state.tick);
		}
		state.lastSleepAtTick = state.tick;
		state.messagesWrittenSinceLastSleep = 0;

		const sleepDurationMinutes = getSleepDurationMinutes();
		state.isAsleep = true;
		state.sleepUntil = new Date(Date.now() + sleepDurationMinutes * 60_000).toISOString();
		console.log(`[novi] promoted ${sleepResult.promotedSummaries.length} memories, now sleeping for ${sleepDurationMinutes}min.`);
	}

	saveState(state);
}
