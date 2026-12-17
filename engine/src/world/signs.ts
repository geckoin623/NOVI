import type { Message, NoviState, Sign, SignKind } from "../types.js";
import { toNoviTime } from "./time.js";

// Only what can be perceived: what a sign means, or that it is meant at all, is left for N-0 to make out.
export const SIGN_PERCEPTIONS: Record<SignKind, { en: string; de: string }> = {
	touch: {
		en: "Something has brushed against it and left it where it was.",
		de: "Etwas hat sie gestreift und liegen lassen."
	},
	echo: {
		en: "Part of its own pattern comes back from it, slightly changed.",
		de: "Ein Teil ihres eigenen Musters kehrt aus ihr zurück, leicht verändert."
	},
	light: {
		en: "A small, warm light glows beside it.",
		de: "Neben ihr glimmt ein kleines, warmes Licht."
	},
	crack: {
		en: "A fine line runs straight across it.",
		de: "Eine feine Linie läuft quer durch sie hindurch."
	}
};

// What is still there when N-0 comes upon it once more.
export const LASTING_PERCEPTIONS: Record<SignKind, { en: string; de: string }> = {
	touch: { en: "Where something brushed against it, it still feels different.", de: "Wo etwas sie gestreift hat, fühlt sie sich noch immer anders an." },
	echo: { en: "The changed pattern still comes back from it.", de: "Das veränderte Muster kehrt noch immer aus ihr zurück." },
	light: { en: "The small light beside it is still glowing.", de: "Das kleine Licht neben ihr glimmt noch immer." },
	crack: { en: "The fine line across it is still there.", de: "Die feine Linie quer durch sie ist noch immer da." }
};

// A sign has to be out of mind for this long before coming upon it again means something.
const MET_AGAIN_AFTER_TICKS = 25;
// Share of its effect a sign keeps each time N-0 returns to it, and how often until it is just part of the place.
const FADE_PER_MEETING = 0.75;
const MAX_MEETINGS = 6;

export function isSignKind(value: unknown): value is SignKind {
	return typeof value === "string" && Object.hasOwn(SIGN_PERCEPTIONS, value);
}

// One sign per cycle keeps an answer something rare.
export function canLeaveSign(state: NoviState, message: Message): boolean {
	const usedThisCycle = state.lastSignAtTick !== null && toNoviTime(state.lastSignAtTick).cycle === toNoviTime(state.tick).cycle;
	return !usedThisCycle && !message.sign;
}

export function unfoundSign(messages: Message[]): Message | undefined {
	return messages.find((m) => m.sign && m.sign.foundAtTick === null);
}

// The sign N-0 comes upon again: the one out of mind the longest.
export function signToMeetAgain(messages: Message[], tick: number): Message | undefined {
	const lastMet = (m: Message) => m.sign!.lastMetAtTick ?? m.sign!.foundAtTick!;
	return messages
		.filter((m) => m.sign && m.sign.foundAtTick !== null && (m.sign.timesMetAgain ?? 0) < MAX_MEETINGS && tick - lastMet(m) >= MET_AGAIN_AFTER_TICKS)
		.sort((a, b) => lastMet(a) - lastMet(b))[0];
}

export function signStrength(sign: Sign): number {
	return FADE_PER_MEETING ** (sign.timesMetAgain ?? 0);
}
