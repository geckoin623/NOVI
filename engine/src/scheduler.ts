import Anthropic from "@anthropic-ai/sdk";
import type { MemoryEntry, NoviState } from "./types.js";
import { resolveAction } from "./world/engine.js";
import { riseOverTime, applyNeedsDelta } from "./mind/needs.js";
import { applyFeelingsDelta } from "./mind/feelings.js";
import { addShortTermMemory, promoteToLongTerm } from "./mind/memory.js";
import { decide } from "./mind/decide.js";
import { sleep as dream } from "./mind/sleep.js";
import { saveState } from "./persistence/store.js";

export interface SchedulerOptions {
	tickIntervalSeconds: number;
	ticksPerSleep: number;
	client: Anthropic;
}

export function startScheduler(state: NoviState, options: SchedulerOptions): NodeJS.Timeout {
	const { tickIntervalSeconds, ticksPerSleep, client } = options;

	const tick = async () => {
		try {
			await runTick(state, client, ticksPerSleep);
		} catch (err) {
			console.error("[novi] tick failed:", err);
		}
	};

	void tick();
	return setInterval(tick, tickIntervalSeconds * 1000);
}

async function runTick(state: NoviState, client: Anthropic, ticksPerSleep: number): Promise<void> {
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
		moodDelta: resolved.moodDelta
	};
	state.shortTermMemory = addShortTermMemory(state.shortTermMemory, entry);
	state.lastTickAt = entry.timestamp;

	console.log(`[novi] tick ${state.tick} @ ${state.zoneId} :: ${decision.action}${decision.target ? ` -> ${decision.target}` : ""} :: "${decision.reason}"`);

	// Sleep: once per configured number of ticks
	if (state.tick - state.lastSleepAtTick >= ticksPerSleep) {
		console.log("[novi] sleeping...");
		const sleepResult = await dream(client, state);
		state.longTermMemory = promoteToLongTerm(state.longTermMemory, sleepResult.promotedSummaries, state.tick);
		if (sleepResult.personalityNote) {
			state.personality = [
				...state.personality,
				{ note: sleepResult.personalityNote.note, noteDe: sleepResult.personalityNote.noteDe, createdAtTick: state.tick }
			];
		}
		state.lastSleepAtTick = state.tick;
		console.log(`[novi] woke up. promoted ${sleepResult.promotedSummaries.length} memories.`);
	}

	saveState(state);
}
