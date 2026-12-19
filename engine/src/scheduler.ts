import Anthropic from "@anthropic-ai/sdk";
import type { Creation, DecideResult, MemoryEntry, NoviState } from "./types.js";
import { resolveAction } from "./world/engine.js";
import { RECENT_MEMORY_WINDOW } from "./world/definition.js";
import { isSleepDue, lastTickOfCycle, toNoviTime } from "./world/time.js";
import { riseOverTime, applyNeedsDelta, varietyRelief } from "./mind/needs.js";
import { applyFeelingsDelta, settleMood } from "./mind/feelings.js";
import { needWeights, updatePersonalityTraits } from "./mind/personality.js";
import { addExperience, addPersonalityNote, addShortTermMemory, familiarity, freshness, noveltyFactor, promoteToLongTerm } from "./mind/memory.js";
import { decide } from "./mind/decide.js";
import { sleep as dream } from "./mind/sleep.js";
import { recoverFromSleep } from "./mind/recovery.js";
import { saveState } from "./persistence/store.js";
import { appendFeedLog } from "./persistence/feedLog.js";
import { appendCreationLog } from "./persistence/creationLog.js";
import { liveOn } from "./world/change.js";

export interface SchedulerOptions {
	tickIntervalSeconds: number;
	client: Anthropic;
}

export interface SchedulerController {
	getTickIntervalSeconds: () => number;
	setTickIntervalSeconds: (seconds: number) => void;
	wakeNow: () => void;
}

export const MIN_TICK_INTERVAL_SECONDS = 5;
export const MAX_TICK_INTERVAL_SECONDS = 600;

export function startScheduler(state: NoviState, options: SchedulerOptions): SchedulerController {
	const { client } = options;
	let tickIntervalSeconds = options.tickIntervalSeconds;
	let timer: NodeJS.Timeout;
	let tickRunning = false;

	const tick = async () => {
		// A slow model call can outlast the interval; ticks must never overlap.
		if (tickRunning) return;
		tickRunning = true;
		try {
			if (state.isAsleep) {
				if (state.sleepUntilTick !== null && state.tick < state.sleepUntilTick) {
					state.tick += 1;
					saveState(state);
					return;
				}
				wake(state);
				console.log("[novi] woke up from sleep.");
			}
			await runTick(state, client);
		} catch (err) {
			console.error("[novi] tick failed:", err);
		} finally {
			tickRunning = false;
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
		wakeNow: () => {
			if (!state.isAsleep) return;
			wake(state);
			console.log("[novi] woken up manually.");
			void tick();
		}
	};
}

function wake(state: NoviState): void {
	const recovered = recoverFromSleep(state.needs, state.feelings, state.tick - state.lastSleepAtTick, needWeights(state.personalityTraits));
	state.needs = recovered.needs;
	state.feelings = recovered.feelings;
	state.isAsleep = false;
	state.sleepUntilTick = null;
	// Whatever changed during sleep is only now there to be noticed, so its notice window starts at waking.
	state.pendingAcknowledgements = state.pendingAcknowledgements.map((a) => ({ ...a, sinceTick: state.tick }));
	saveState(state);
}

// What the world did to a creation on its own. No thought lies behind it, so the reason stays empty.
function logWorldEvent(type: "changed" | "faded", c: Creation, tick: number): void {
	appendCreationLog({ creationId: c.id, type, tick, zoneId: c.zoneId, name: c.name, nameDe: c.nameDe, form: c.form, formDe: c.formDe, reason: "", reasonDe: "" });
}

async function runTick(state: NoviState, client: Anthropic): Promise<void> {
	const before = { tick: state.tick, needs: state.needs, feelings: state.feelings };
	state.tick += 1;

	// Feel: needs grow with time passing, each as fast as N-0's personality makes it (Sense is implicit in the payload decide() builds).
	state.needs = riseOverTime(state.needs, needWeights(state.personalityTraits));

	const whenChoosing = { needs: state.needs, feelings: state.feelings };
	const firstNoticed = state.pendingAcknowledgements.filter((a) => !a.noticed);

	// Decide: a deleted message stays in state.pendingAcknowledgements (and so in decide()'s
	// "noticedChanges") for RECENT_MEMORY_WINDOW ticks — the same horizon as any other memory — so
	// N-0 may react to it on any of several ticks, whenever it genuinely occurs to it, or never.
	let decision: DecideResult;
	try {
		decision = await decide(client, state);
	} catch (err) {
		// An unreachable model is an outage of the outside world: for N-0 this tick never happened.
		state.tick = before.tick;
		state.needs = before.needs;
		throw err;
	}

	// Drop notices that have aged out of that window, unmentioned — not a standing fact forever.
	state.pendingAcknowledgements = state.pendingAcknowledgements.map((a) => ({ ...a, noticed: true })).filter((a) => state.tick - a.sinceTick < RECENT_MEMORY_WINDOW);

	// World resolves the action (world controls what actually happens)
	const resolved = resolveAction(state, decision.action, decision.target, decision.creation);

	// Habituation: what filled the recent past pays off less, so N-0 feels routine wearing thin
	// instead of settling into a loop that never stops rewarding it.
	// A sign is never routine, however familiar the watching that led to it.
	const foundSign = resolved.foundSignOnMessageId !== undefined;
	const familiar = foundSign ? 0 : familiarity(state.shortTermMemory, decision.action, resolved.newZoneId);
	const fresh = foundSign ? 1 : freshness(state.shortTermMemory, decision.action, resolved.newZoneId);
	const effectiveMoodDelta = resolved.moodDelta > 0 ? resolved.moodDelta * noveltyFactor(familiar) : resolved.moodDelta;
	// A failed attempt is no change of anything.
	const needsDelta = resolved.valid ? { ...resolved.needsDelta, variety: -varietyRelief(foundSign ? 1 : (resolved.novelty ?? 0), fresh) } : resolved.needsDelta;

	// Apply consequences
	state.needs = applyNeedsDelta(state.needs, needsDelta);
	state.feelings = applyFeelingsDelta(settleMood(state.feelings, state.needs), effectiveMoodDelta, resolved.energyDelta);
	state.zoneId = resolved.newZoneId;
	// A failed attempt teaches nothing about what the action itself does.
	if (resolved.valid) {
		state.experience = addExperience(state.experience, decision.action, state.zoneId, before, state, effectiveMoodDelta);
	}
	state.creations = resolved.nextCreations;
	state.personalityTraits = updatePersonalityTraits(state.personalityTraits, decision.action);

	// Speak: the model's reason + the world's outcome become one memory entry
	const entry: MemoryEntry = {
		tick: state.tick,
		zoneId: state.zoneId,
		action: decision.action,
		target: decision.target,
		reason: decision.reason,
		reasonDe: decision.reasonDe,
		outcome: resolved.outcome,
		outcomeDe: resolved.outcomeDe,
		moodDelta: effectiveMoodDelta,
		needs: state.needs,
		feelings: state.feelings,
		whenChoosing,
		...(firstNoticed.length > 0 && { noticedTakings: firstNoticed.map(({ text, textDe }) => ({ text, textDe })) })
	};
	state.shortTermMemory = addShortTermMemory(state.shortTermMemory, entry);
	appendFeedLog(entry);

	if (resolved.creationEvent) {
		const { type, creation } = resolved.creationEvent;
		appendCreationLog({
			creationId: creation.id,
			type,
			tick: state.tick,
			zoneId: creation.zoneId,
			name: creation.name,
			nameDe: creation.nameDe,
			form: creation.form,
			formDe: creation.formDe,
			reason: decision.reason,
			reasonDe: decision.reasonDe
		});
	}

	if (resolved.foundSignOnMessageId) {
		state.messages = state.messages.map((m) => (m.id === resolved.foundSignOnMessageId && m.sign ? { ...m, sign: { ...m.sign, foundAtTick: state.tick } } : m));
	}

	if (resolved.noticedFadedId) {
		state.fadedAway = state.fadedAway.filter((f) => f.id !== resolved.noticedFadedId);
	}

	if (resolved.metSignOnMessageId) {
		state.messages = state.messages.map((m) =>
			m.id === resolved.metSignOnMessageId && m.sign ? { ...m, sign: { ...m.sign, lastMetAtTick: state.tick, timesMetAgain: (m.sign.timesMetAgain ?? 0) + 1 } } : m
		);
	}

	if (decision.action === "signal") {
		state.lastCallAtTick = state.tick;
	}

	if (decision.action === "message" && resolved.valid) {
		state.messages = [
			...state.messages,
			{ id: String(state.tick), tick: state.tick, text: decision.reason, textDe: decision.reasonDe }
		];
		state.messagesWrittenSinceLastSleep += 1;
	}

	const now = toNoviTime(state.tick);
	console.log(`[novi] cycle ${now.cycle}, tick ${now.tick} @ ${state.zoneId} :: ${decision.action}${decision.target ? ` -> ${decision.target}` : ""} :: "${decision.reason}"`);

	// Persist before the sleep call, so a shutdown during it can't replay this tick.
	saveState(state);

	// Sleep: once per cycle, lasting until the cycle's end
	if (isSleepDue(state.tick, state.lastSleepAtTick)) {
		console.log("[novi] sleeping...");
		const sleepResult = await dream(client, state);
		state.longTermMemory = promoteToLongTerm(state.longTermMemory, sleepResult.promotedSummaries, state.tick);
		if (sleepResult.personalityNote) {
			state.personality = addPersonalityNote(state.personality, sleepResult.personalityNote, state.tick);
		}
		// While N-0 sleeps, the world goes on without it.
		const before = state.creations;
		const change = await liveOn(client, state, state.lastSleepAtTick);
		state.creations = change.creations;
		state.fadedAway = [...state.fadedAway, ...change.faded];
		for (const c of change.changed) logWorldEvent("changed", c, state.tick);
		for (const f of change.faded) logWorldEvent("faded", before.find((c) => c.id === f.id)!, state.tick);
		if (change.changed.length + change.faded.length > 0) {
			console.log(`[novi] the world changed ${change.changed.length} creations, ${change.faded.length} faded away.`);
		}
		state.lastSleepAtTick = state.tick;
		state.messagesWrittenSinceLastSleep = 0;

		state.isAsleep = true;
		state.sleepUntilTick = lastTickOfCycle(state.tick);
		saveState(state);
		console.log(`[novi] promoted ${sleepResult.promotedSummaries.length} memories, now sleeping for ${state.sleepUntilTick - state.tick} ticks.`);
	}
}
