import type { MemoryEntry, NoviState, SignKind } from "../types.js";
import { SIGN_PERCEPTIONS } from "../world/signs.js";
import { readFeedLog } from "./feedLog.js";

// One message and everything that came of it, put together for the viewer. N-0 itself only ever
// lives the single moments and is never told that they belong together.
export interface Exchange {
	id: string;
	tick: number;
	text: string;
	textDe: string;
	isThere: boolean; // false once it was taken
	takenAtTick: number | null; // null also when it was taken before that was recorded
	sign: { kind: SignKind; leftAtTick: number | null; foundAtTick: number | null } | null;
	reaction: { tick: number; text: string; textDe: string } | null; // the first thought that knew of the sign
	metAgainAtTicks: number[];
}

// Enough of a message to recognise it in an outcome that only quotes its beginning.
const RECOGNISABLE_LENGTH = 40;

const wasWritten = (e: MemoryEntry) => e.action === "message" && !/^(An attempt|Reaches for)/.test(e.outcome);

function signKindIn(outcome: string): SignKind | undefined {
	return (Object.keys(SIGN_PERCEPTIONS) as SignKind[]).find((kind) => outcome.includes(SIGN_PERCEPTIONS[kind].en));
}

export function readConversation(state: NoviState): Exchange[] {
	const { entries } = readFeedLog(null, Infinity);
	const exchanges: Exchange[] = [];
	const add = (tick: number, text: string, textDe: string) =>
		exchanges.push({ id: String(tick), tick, text, textDe, isThere: false, takenAtTick: null, sign: null, reaction: null, metAgainAtTicks: [] });

	entries.forEach((e, i) => {
		if (wasWritten(e)) {
			add(e.tick, e.reason, e.reasonDe);
		} else if (e.action === "message-received") {
			const taken = exchanges.findLast((x) => x.text === e.reason && x.takenAtTick === null);
			if (taken) taken.takenAtTick = e.tick;
		} else if (e.outcome.startsWith("Came upon a trace left earlier")) {
			const found = exchanges.findLast((x) => e.outcome.includes(`"${x.text}"`));
			const kind = signKindIn(e.outcome);
			if (!found || !kind) return;
			found.sign = { kind, leftAtTick: null, foundAtTick: e.tick };
			const next = entries.slice(i + 1).find((n) => n.action !== "message-received");
			if (next) found.reaction = { tick: next.tick, text: next.reason, textDe: next.reasonDe };
		} else if (e.outcome.startsWith("Came upon the changed trace again")) {
			exchanges.findLast((x) => e.outcome.includes(`"${x.text.slice(0, RECOGNISABLE_LENGTH)}`))?.metAgainAtTicks.push(e.tick);
		}
	});

	for (const message of state.messages) {
		if (!exchanges.some((x) => x.id === message.id)) add(message.tick, message.text, message.textDe);
		const exchange = exchanges.find((x) => x.id === message.id)!;
		exchange.isThere = true;
		if (message.sign) {
			const { kind, leftAtTick, foundAtTick } = message.sign;
			exchange.sign = { kind, leftAtTick, foundAtTick };
		}
	}
	return exchanges.sort((a, b) => a.tick - b.tick);
}
