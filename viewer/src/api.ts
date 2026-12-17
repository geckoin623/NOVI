import type { CreationLogEntry, CycleReview, Exchange, MemoryEntry, NoviState, SignKind } from "./types";

// Same host the viewer was opened from, so other devices on the network reach the engine too.
const ENGINE_URL = import.meta.env.VITE_ENGINE_URL ?? `http://${window.location.hostname}:4310`;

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

export async function wakeUp(): Promise<void> {
	const res = await fetch(`${ENGINE_URL}/wake-up`, { method: "POST" });
	if (!res.ok) {
		throw new Error(`Engine responded with ${res.status}`);
	}
}

// Newest first. With `before`, only entries older than that tick count, so pages stay put while new ones arrive.
export async function fetchFeed({
	before,
	offset = 0,
	limit,
	action,
	zoneId
}: {
	before?: number | null;
	offset?: number;
	limit: number;
	action?: string;
	zoneId?: string;
}): Promise<{ entries: MemoryEntry[]; total: number }> {
	const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
	if (before != null) params.set("before", String(before));
	if (action) params.set("action", action);
	if (zoneId) params.set("zone", zoneId);
	const res = await fetch(`${ENGINE_URL}/feed?${params.toString()}`);
	if (!res.ok) {
		throw new Error(`Engine responded with ${res.status}`);
	}
	const data = (await res.json()) as { entries: MemoryEntry[]; total: number };
	return { entries: data.entries.reverse(), total: data.total };
}

export async function fetchCreationLog(): Promise<CreationLogEntry[]> {
	const res = await fetch(`${ENGINE_URL}/creation-log`);
	if (!res.ok) {
		throw new Error(`Engine responded with ${res.status}`);
	}
	return res.json() as Promise<CreationLogEntry[]>;
}

export async function fetchConversation(): Promise<Exchange[]> {
	const res = await fetch(`${ENGINE_URL}/conversation`);
	if (!res.ok) {
		throw new Error(`Engine responded with ${res.status}`);
	}
	return res.json() as Promise<Exchange[]>;
}

export async function fetchCycle(cycle: number): Promise<CycleReview> {
	const res = await fetch(`${ENGINE_URL}/cycles/${cycle}`);
	if (!res.ok) {
		throw new Error(`Engine responded with ${res.status}`);
	}
	return res.json() as Promise<CycleReview>;
}

export async function leaveSign(id: string, kind: SignKind): Promise<void> {
	const res = await fetch(`${ENGINE_URL}/messages/${encodeURIComponent(id)}/sign`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ kind })
	});
	if (!res.ok) {
		throw new Error(`Engine responded with ${res.status}`);
	}
}

export async function deleteMessage(id: string): Promise<void> {
	const res = await fetch(`${ENGINE_URL}/messages/${encodeURIComponent(id)}`, { method: "DELETE" });
	if (!res.ok) {
		throw new Error(`Engine responded with ${res.status}`);
	}
}
