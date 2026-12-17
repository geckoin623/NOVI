import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { CreationLogEntry } from "../types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CREATION_LOG_PATH = join(__dirname, "..", "..", "..", "data", "creation-log.jsonl");

// The life story of every creation, for the viewer only. It lives outside the state on purpose:
// what N-0 dissolved is gone for N-0, so none of this may ever reach decide() or sleep().
export function appendCreationLog(entry: CreationLogEntry): void {
	mkdirSync(dirname(CREATION_LOG_PATH), { recursive: true });
	appendFileSync(CREATION_LOG_PATH, `${JSON.stringify(entry)}\n`, "utf-8");
}

export function readCreationLog(): CreationLogEntry[] {
	if (!existsSync(CREATION_LOG_PATH)) return [];
	return readFileSync(CREATION_LOG_PATH, "utf-8")
		.split("\n")
		.filter(Boolean)
		.map((l) => JSON.parse(l) as CreationLogEntry);
}
