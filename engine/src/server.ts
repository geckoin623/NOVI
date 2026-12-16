import { createServer, type IncomingMessage } from "node:http";
import type { NoviState } from "./types.js";
import type { SchedulerController } from "./scheduler.js";
import { readFeedLog } from "./persistence/feedLog.js";
import { saveState } from "./persistence/store.js";
import { applyNeedsDelta } from "./mind/needs.js";
import { applyFeelingsDelta } from "./mind/feelings.js";

function readBody(req: IncomingMessage): Promise<string> {
	return new Promise((resolve, reject) => {
		let data = "";
		req.on("data", (chunk) => (data += chunk));
		req.on("end", () => resolve(data));
		req.on("error", reject);
	});
}

export function startServer(getState: () => NoviState, port: number, scheduler: SchedulerController) {
	const server = createServer((req, res) => {
		res.setHeader("Access-Control-Allow-Origin", "*");
		res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
		res.setHeader("Access-Control-Allow-Headers", "Content-Type");

		if (req.method === "OPTIONS") {
			res.statusCode = 204;
			res.end();
			return;
		}

		if (req.url === "/state" && req.method === "GET") {
			res.setHeader("Content-Type", "application/json");
			res.end(JSON.stringify(getState()));
			return;
		}

		if (req.url?.startsWith("/feed") && req.method === "GET") {
			const url = new URL(req.url, "http://localhost");
			const beforeParam = url.searchParams.get("before");
			const limitParam = url.searchParams.get("limit");
			const actionParam = url.searchParams.get("action");
			const before = beforeParam ? Number(beforeParam) : null;
			const limit = limitParam ? Number(limitParam) : 30;
			res.setHeader("Content-Type", "application/json");
			res.end(JSON.stringify(readFeedLog(before, limit, actionParam)));
			return;
		}

		if (req.url?.startsWith("/messages/") && req.method === "DELETE") {
			const id = decodeURIComponent(req.url.slice("/messages/".length));
			const state = getState();
			const deleted = state.messages.find((m) => m.id === id);
			if (deleted) {
				// Something real changed right now, independent of whether/when N-0 ever consciously notices it.
				state.needs = applyNeedsDelta(state.needs, { resonance: -0.3 });
				state.feelings = applyFeelingsDelta(state.feelings, 0.2, 0);
				state.pendingAcknowledgements = [...state.pendingAcknowledgements, { text: deleted.text, textDe: deleted.textDe, sinceTick: state.tick }];
			}
			state.messages = state.messages.filter((m) => m.id !== id);
			saveState(state);
			res.statusCode = 204;
			res.end();
			return;
		}

		if (req.url === "/tick-interval" && req.method === "GET") {
			res.setHeader("Content-Type", "application/json");
			res.end(JSON.stringify({ tickIntervalSeconds: scheduler.getTickIntervalSeconds() }));
			return;
		}

		if (req.url === "/tick-interval" && req.method === "POST") {
			void (async () => {
				try {
					const body = JSON.parse(await readBody(req)) as { seconds?: unknown };
					const seconds = Number(body.seconds);
					if (!Number.isFinite(seconds)) {
						res.statusCode = 400;
						res.end(JSON.stringify({ error: "seconds must be a finite number" }));
						return;
					}
					scheduler.setTickIntervalSeconds(seconds);
					res.setHeader("Content-Type", "application/json");
					res.end(JSON.stringify({ tickIntervalSeconds: scheduler.getTickIntervalSeconds() }));
				} catch {
					res.statusCode = 400;
					res.end(JSON.stringify({ error: "invalid request body" }));
				}
			})();
			return;
		}

		if (req.url === "/sleep-duration" && req.method === "GET") {
			res.setHeader("Content-Type", "application/json");
			res.end(JSON.stringify({ sleepDurationMinutes: scheduler.getSleepDurationMinutes() }));
			return;
		}

		if (req.url === "/sleep-duration" && req.method === "POST") {
			void (async () => {
				try {
					const body = JSON.parse(await readBody(req)) as { minutes?: unknown };
					const minutes = Number(body.minutes);
					if (!Number.isFinite(minutes)) {
						res.statusCode = 400;
						res.end(JSON.stringify({ error: "minutes must be a finite number" }));
						return;
					}
					scheduler.setSleepDurationMinutes(minutes);
					res.setHeader("Content-Type", "application/json");
					res.end(JSON.stringify({ sleepDurationMinutes: scheduler.getSleepDurationMinutes() }));
				} catch {
					res.statusCode = 400;
					res.end(JSON.stringify({ error: "invalid request body" }));
				}
			})();
			return;
		}

		if (req.url === "/wake-up" && req.method === "POST") {
			scheduler.wakeNow();
			res.statusCode = 204;
			res.end();
			return;
		}

		res.statusCode = 404;
		res.end("not found");
	});

	server.listen(port, () => {
		console.log(`[novi] viewer API listening on http://localhost:${port}/state`);
	});

	return server;
}
