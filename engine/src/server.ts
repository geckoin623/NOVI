import { createServer, type IncomingMessage } from "node:http";
import type { NoviState } from "./types.js";
import type { SchedulerController } from "./scheduler.js";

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
		res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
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

		res.statusCode = 404;
		res.end("not found");
	});

	server.listen(port, () => {
		console.log(`[novi] viewer API listening on http://localhost:${port}/state`);
	});

	return server;
}
