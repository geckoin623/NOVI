// One mind for waking and dreaming.
export const MODEL = "claude-haiku-5-5";

// Every token of this is paid for on every tick: no indentation, and no digits beyond what N-0 could tell apart.
export function toPromptJson(payload: unknown): string {
	return JSON.stringify(payload, (_key, value: unknown) => (typeof value === "number" ? Math.round(value * 1000) / 1000 : value));
}
