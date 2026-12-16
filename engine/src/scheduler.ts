import Anthropic from "@anthropic-ai/sdk";
import type { MemoryEntry, NoviState } from "./types.js";
import { resolveAction } from "./world/engine.js";
import { RECENT_MEMORY_WINDOW } from "./world/definition.js";
import { riseOverTime, applyNeedsDelta } from "./mind/needs.js";
import { applyFeelingsDelta } from "./mind/feelings.js";
import { updatePersonalityTraits } from "./mind/personality.js";
import { addPersonalityNote, addShortTermMemory, computeBoredom, promoteToLongTerm, BOREDOM_DAMPEN_MAX } from "./mind/memory.js";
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
	state.tick += 1;

	// Feel: needs drift upward with time passing (Sense is implicit in the payload decide() builds).
	state.needs = riseOverTime(state.needs);

	// Decide: a deleted message stays in state.pendingAcknowledgements (and so in decide()'s
	// "noticedChanges") for RECENT_MEMORY_WINDOW ticks — the same horizon as any other memory — so
	// N-0 may react to it on any of several ticks, whenever it genuinely occurs to it, or never.
	const decision = await decide(client, state);

	// Drop notices that have aged out of that window, unmentioned — not a standing fact forever.
	state.pendingAcknowledgements = state.pendingAcknowledgements.filter((a) => state.tick - a.sinceTick < RECENT_MEMORY_WINDOW);

	// World resolves the action (world controls what actually happens)
	const resolved = resolveAction(state, decision.action, decision.target);

	// Habituation: repeating the same action in the same zone pays off less each time, so N-0 feels
	// routine wearing thin instead of settling into a loop that never stops rewarding it.
	const boredom = computeBoredom(state.shortTermMemory, decision.action, resolved.newZoneId);
	const effectiveMoodDelta = resolved.moodDelta > 0 ? resolved.moodDelta * (1 - boredom * BOREDOM_DAMPEN_MAX) : resolved.moodDelta;

	// Apply consequences
	state.needs = applyNeedsDelta(state.needs, resolved.needsDelta);
	state.feelings = applyFeelingsDelta(state.feelings, effectiveMoodDelta, resolved.energyDelta);
	state.feelings = { ...state.feelings, boredom };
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
		moodDelta: effectiveMoodDelta,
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
