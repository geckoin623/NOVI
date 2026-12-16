import type { NoviState } from "./types";

const ENGINE_URL = import.meta.env.VITE_ENGINE_URL ?? "http://localhost:4310";

export async function fetchState(): Promise<NoviState> {
	const res = await fetch(`${ENGINE_URL}/state`);
	if (!res.ok) {
		throw new Error(`Engine responded with ${res.status}`);
	}
	return res.json() as Promise<NoviState>;
}

export async function fetchTickInterval(): Promise<number> {
	const res = await fetch(`${ENGINE_URL}/tick-interval`);
	if (!res.ok) {
		throw new Error(`Engine responded with ${res.status}`);
	}
	const data = (await res.json()) as { tickIntervalSeconds: number };
	return data.tickIntervalSeconds;
}

export async function setTickInterval(seconds: number): Promise<number> {
	const res = await fetch(`${ENGINE_URL}/tick-interval`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ seconds })
	});
	if (!res.ok) {
		throw new Error(`Engine responded with ${res.status}`);
	}
	const data = (await res.json()) as { tickIntervalSeconds: number };
	return data.tickIntervalSeconds;
}
