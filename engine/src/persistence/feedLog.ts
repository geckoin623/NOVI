import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Contact, MemoryEntry, NoviState } from "../types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FEED_LOG_PATH = join(__dirname, "..", "..", "..", "data", "feed-log.jsonl");

function ensureDir(): void {
	const dir = dirname(FEED_LOG_PATH);
	if (!existsSync(dir)) {
		mkdirSync(dir, { recursive: true });
	}
}

// Unlike shortTermMemory (bounded, used for decide() cost), this archive is append-only
// and never truncated, so the viewer can page all the way back to the first entry.
export function appendFeedLog(entry: MemoryEntry): void {
	ensureDir();
	appendFileSync(FEED_LOG_PATH, `${JSON.stringify(entry)}\n`, "utf-8");
}

// Backfills the archive once from existing shortTermMemory, if the log doesn't exist yet,
// so history isn't lost for a state.json that predates this feature.
export function seedFeedLogIfMissing(state: NoviState): void {
	if (existsSync(FEED_LOG_PATH)) return;
	ensureDir();
	const lines = state.shortTermMemory.map((e) => JSON.stringify(e)).join("\n");
	writeFileSync(FEED_LOG_PATH, lines.length > 0 ? `${lines}\n` : "", "utf-8");
}

// Entries archived before contact was recorded reveal it by what happened.
function contactFromArchive(entry: MemoryEntry): Contact | undefined {
	if (entry.contact) return entry.contact;
	if (entry.action === "message-received" || entry.outcome.startsWith("Came upon a trace left earlier")) return "to-n0";
	if (entry.action === "message" && !/^(An attempt|Reaches for)/.test(entry.outcome)) return "from-n0";
	return undefined;
}

// One page of the archive in chronological order; offset counts back from the newest match.
// "contact" in place of an action keeps every moment between N-0 and the outside.
export function readFeedLog(
	beforeTick: number | null,
	limit: number,
	action?: string | null,
	zoneId?: string | null,
	offset = 0
): { entries: MemoryEntry[]; total: number } {
	if (!existsSync(FEED_LOG_PATH)) {
		return { entries: [], total: 0 };
	}
	const lines = readFileSync(FEED_LOG_PATH, "utf-8").split("\n").filter(Boolean);
	// Entries archived before Novi had its own time still carry a real-world timestamp; never hand it out.
	const all = lines.map((l) => {
		const { timestamp: _realWorldTime, ...entry } = JSON.parse(l) as MemoryEntry & { timestamp?: unknown };
		return { ...entry, contact: contactFromArchive(entry as MemoryEntry) } as MemoryEntry;
	});
	const filtered = all
		.filter((e) => (beforeTick == null ? true : e.tick < beforeTick))
		.filter((e) => (action === "contact" ? e.contact !== undefined : action ? e.action === action : true))
		.filter((e) => (zoneId ? e.zoneId === zoneId : true));
	const end = Math.max(0, filtered.length - offset);
	return { entries: filtered.slice(Math.max(0, end - limit), end), total: filtered.length };
}
