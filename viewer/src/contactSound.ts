import { useEffect, useRef } from "react";
import type { NoviState } from "./types";

type ContactSound = "signal" | "message" | "failed" | "noticed" | "reaction";

// Mirror engine/src/persistence/conversation.ts, which decides what shows up in the conversation.
const MESSAGE_FAILED = /^(An attempt|Reaches for)/;
const SIGN_FOUND = /^Came upon a trace left earlier/;
const SIGN_MET_AGAIN = /^Came upon the changed trace again/;

let audioContext: AudioContext | null = null;

// Browsers only allow sound after the page was touched once, so the context is unlocked on the first gesture.
function getAudioContext(): AudioContext | null {
	if (!audioContext) {
		const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!Ctor) return null;
		audioContext = new Ctor();
	}
	return audioContext;
}

function unlockAudio() {
	void getAudioContext()?.resume();
}

function playTone(ctx: AudioContext, frequency: number, startAt: number, duration: number, peak: number) {
	const osc = ctx.createOscillator();
	const gain = ctx.createGain();
	osc.type = "sine";
	osc.frequency.setValueAtTime(frequency, startAt);
	gain.gain.setValueAtTime(0, startAt);
	gain.gain.linearRampToValueAtTime(peak, startAt + 0.02);
	gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
	osc.connect(gain).connect(ctx.destination);
	osc.start(startAt);
	osc.stop(startAt + duration + 0.05);
}

const SOUNDS: Record<ContactSound, (ctx: AudioContext, at: number) => void> = {
	// A call: two soft notes rising, like a voice going out.
	signal: (ctx, at) => {
		playTone(ctx, 440, at, 0.5, 0.15);
		playTone(ctx, 660, at + 0.22, 0.7, 0.15);
	},
	// A message left behind: a brighter three-note chime.
	message: (ctx, at) => {
		playTone(ctx, 784, at, 0.35, 0.12);
		playTone(ctx, 988, at + 0.12, 0.35, 0.12);
		playTone(ctx, 1319, at + 0.24, 0.6, 0.1);
	},
	// A message that couldn't be left behind: the chime falling away, muffled.
	failed: (ctx, at) => {
		playTone(ctx, 784, at, 0.3, 0.09);
		playTone(ctx, 587, at + 0.14, 0.6, 0.08);
	},
	// N-0 comes upon your reaction: one high, glassy note that lingers.
	noticed: (ctx, at) => {
		playTone(ctx, 1568, at, 1.4, 0.08);
		playTone(ctx, 2349, at, 0.9, 0.03);
	},
	// N-0's first thought with your reaction in mind: a low, warm chord opening up.
	reaction: (ctx, at) => {
		playTone(ctx, 262, at, 1.2, 0.12);
		playTone(ctx, 330, at + 0.15, 1.1, 0.11);
		playTone(ctx, 392, at + 0.3, 1.3, 0.1);
	}
};

function play(sounds: ContactSound[]) {
	const ctx = getAudioContext();
	if (!ctx || ctx.state !== "running") return;
	sounds.forEach((sound, i) => SOUNDS[sound](ctx, ctx.currentTime + i * 1.1));
}

// Plays a sound for what lands in the conversation from N-0's side, and for every call.
// Silent on the first load, so nothing old rings.
export function useContactSound(state: NoviState | null) {
	const lastSeenTick = useRef<number | null>(null);
	// Set once N-0 first comes upon a sign: its next thought shows up in the conversation as the reaction.
	const awaitingReaction = useRef(false);

	useEffect(() => {
		window.addEventListener("pointerdown", unlockAudio);
		window.addEventListener("keydown", unlockAudio);
		return () => {
			window.removeEventListener("pointerdown", unlockAudio);
			window.removeEventListener("keydown", unlockAudio);
		};
	}, []);

	const entries = state?.shortTermMemory;

	useEffect(() => {
		if (!entries || entries.length === 0) return;
		const newestTick = entries[entries.length - 1].tick;
		if (lastSeenTick.current === null) {
			lastSeenTick.current = newestTick;
			return;
		}
		const since = lastSeenTick.current;
		if (newestTick <= since) return;
		lastSeenTick.current = newestTick;

		const sounds = new Set<ContactSound>();
		for (const e of entries.filter((entry) => entry.tick > since)) {
			if (awaitingReaction.current) {
				sounds.add("reaction");
				awaitingReaction.current = false;
			}
			if (e.action === "signal") sounds.add("signal");
			if (e.action === "message") sounds.add(MESSAGE_FAILED.test(e.outcome) ? "failed" : "message");
			// A taken message is noticed while choosing, so the thought of this very entry is the reaction.
			if (e.noticedTakings?.length) {
				sounds.add("noticed");
				sounds.add("reaction");
			}
			if (SIGN_FOUND.test(e.outcome)) {
				sounds.add("noticed");
				awaitingReaction.current = true;
			} else if (SIGN_MET_AGAIN.test(e.outcome)) {
				sounds.add("noticed");
			}
		}
		if (sounds.size > 0) play([...sounds]);
	}, [entries]);
}
