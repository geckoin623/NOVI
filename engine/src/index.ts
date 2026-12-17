import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { loadOrCreateState } from "./persistence/store.js";
import { readFeedLog, seedFeedLogIfMissing } from "./persistence/feedLog.js";
import { experienceFromHistory } from "./mind/memory.js";
import { startScheduler } from "./scheduler.js";
import { startServer } from "./server.js";
import { toNoviTime } from "./world/time.js";

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
	throw new Error("ANTHROPIC_API_KEY is missing. Copy .env.example to .env and set it.");
}

const tickIntervalSeconds = Number(process.env.TICK_INTERVAL_SECONDS ?? 20);
const port = Number(process.env.PORT ?? 4310);

const client = new Anthropic({ apiKey });
const state = loadOrCreateState();
seedFeedLogIfMissing(state);
state.experience ??= experienceFromHistory(readFeedLog(null, Infinity).entries);

const { cycle, tick } = toNoviTime(state.tick);
console.log(`[novi] ${state.name} resuming at cycle ${cycle}, tick ${tick} in ${state.zoneId}.`);

const scheduler = startScheduler(state, { tickIntervalSeconds, client });
startServer(() => state, port, scheduler);
