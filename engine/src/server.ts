import { createServer, type IncomingMessage } from "node:http";
import type { NoviState } from "./types.js";
import type { SchedulerController } from "./scheduler.js";
import { appendFeedLog, readFeedLog } from "./persistence/feedLog.js";
import { readCreationLog } from "./persistence/creationLog.js";
import { readConversation } from "./persistence/conversation.js";
import { readCycle } from "./persistence/cycleReview.js";
import { saveState } from "./persistence/store.js";
import { applyNeedsDelta } from "./mind/needs.js";
import { applyFeelingsDelta } from "./mind/feelings.js";
import { canLeaveSign, isSignKind } from "./world/signs.js";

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
			const zoneParam = url.searchParams.get("zone");
			const before = beforeParam ? Number(beforeParam) : null;
			const limit = limitParam ? Number(limitParam) : 30;
			const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
			res.setHeader("Content-Type", "application/json");
			res.end(JSON.stringify(readFeedLog(before, limit, actionParam, zoneParam, offset)));
			return;
		}

		if (req.url === "/conversation" && req.method === "GET") {
			res.setHeader("Content-Type", "application/json");
			res.end(JSON.stringify(readConversation(getState())));
			return;
		}

		const cyclePath = req.url?.match(/^\/cycles\/([1-9]\d*)$/);
		if (cyclePath && req.method === "GET") {
			res.setHeader("Content-Type", "application/json");
			res.end(JSON.stringify(readCycle(Number(cyclePath[1]))));
			return;
		}

		if (req.url === "/creation-log" && req.method === "GET") {
			res.setHeader("Content-Type", "application/json");
			res.end(JSON.stringify(readCreationLog()));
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
				// For the viewer's archive only; N-0 gets to notice it through its pendingAcknowledgements.
				appendFeedLog({
					tick: state.tick,
					zoneId: "the-signal-field",
					action: "message-received",
					target: null,
					reason: deleted.text,
					reasonDe: deleted.textDe,
					outcome: "The message that was left behind is gone from where it was placed. Something out there took it.",
					outcomeDe: "Die hinterlassene Botschaft ist von dort verschwunden, wo sie lag. Etwas da draußen hat sie aufgenommen.",
					moodDelta: 0.2,
					needs: state.needs,
					feelings: state.feelings
				});
			}
			state.messages = state.messages.filter((m) => m.id !== id);
			saveState(state);
			res.statusCode = 204;
			res.end();
			return;
		}

		const signPath = req.url?.match(/^\/messages\/([^/]+)\/sign$/);
		if (signPath && req.method === "POST") {
			void (async () => {
				try {
					const { kind } = JSON.parse(await readBody(req)) as { kind?: unknown };
					const id = decodeURIComponent(signPath[1]);
					const state = getState();
					const message = state.messages.find((m) => m.id === id);
					if (!isSignKind(kind) || !message || !canLeaveSign(state, message)) {
						res.statusCode = !isSignKind(kind) ? 400 : !message ? 404 : 409;
						res.end();
						return;
					}
					// Nothing is felt yet: unlike a message being taken, a sign only counts once N-0 comes upon it.
					state.messages = state.messages.map((m) => (m.id === id ? { ...m, sign: { kind, leftAtTick: state.tick, foundAtTick: null } } : m));
					state.lastSignAtTick = state.tick;
					saveState(state);
					res.statusCode = 204;
					res.end();
				} catch {
					res.statusCode = 400;
					res.end(JSON.stringify({ error: "invalid request body" }));
				}
			})();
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
