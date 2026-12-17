import type { Message, NoviState, SignKind } from "../types.js";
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
