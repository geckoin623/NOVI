import { createServer } from "node:http";
import type { NoviState } from "./types.js";

export function startServer(getState: () => NoviState, port: number) {
	const server = createServer((req, res) => {
		res.setHeader("Access-Control-Allow-Origin", "*");

		if (req.url === "/state" && req.method === "GET") {
			res.setHeader("Content-Type", "application/json");
			res.end(JSON.stringify(getState()));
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
