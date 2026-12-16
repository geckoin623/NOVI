import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { loadOrCreateState } from "./persistence/store.js";
import { seedFeedLogIfMissing } from "./persistence/feedLog.js";
import { startScheduler } from "./scheduler.js";
import { startServer } from "./server.js";

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
	throw new Error("ANTHROPIC_API_KEY is missing. Copy .env.example to .env and set it.");
}

const tickIntervalSeconds = Number(process.env.TICK_INTERVAL_SECONDS ?? 20);
const ticksPerSleep = Number(process.env.TICKS_PER_SLEEP ?? 200);
const sleepDurationMinutes = Number(process.env.SLEEP_DURATION_MINUTES ?? 60);
const port = Number(process.env.PORT ?? 4310);

const client = new Anthropic({ apiKey });
const state = loadOrCreateState();
seedFeedLogIfMissing(state);

console.log(`[novi] ${state.name} resuming at tick ${state.tick} in ${state.zoneId}.`);

const scheduler = startScheduler(state, { tickIntervalSeconds, ticksPerSleep, sleepDurationMinutes, client });
startServer(() => state, port, scheduler);
