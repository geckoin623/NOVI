import type { NoviState } from "./types";

const ENGINE_URL = import.meta.env.VITE_ENGINE_URL ?? "http://localhost:4310";

export async function fetchState(): Promise<NoviState> {
	const res = await fetch(`${ENGINE_URL}/state`);
	if (!res.ok) {
		throw new Error(`Engine responded with ${res.status}`);
	}
	return res.json() as Promise<NoviState>;
}
