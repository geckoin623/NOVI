export type NeedKey = "rest" | "variety" | "expression" | "resonance";

export type PersonalityTraitKey = "curiosity" | "calm" | "expressiveness" | "sociability";

export type PersonalityTraits = Record<PersonalityTraitKey, number>;

export interface MemoryEntry {
	tick: number;
	zoneId: string;
	action: string;
	target: string | null;
	reason: string;
	reasonDe: string;
	outcome: string;
	outcomeDe: string;
	moodDelta: number;
	needs: Record<string, number>; // older entries carry needs N-0 no longer has
	feelings: { mood: number; energy: number; boredom?: number }; // boredom was a feeling once
	noticedTakings?: { text: string; textDe: string }[];
}

export interface LongTermMemory {
	summary: string;
	summaryDe: string;
	weight: number;
	createdAtTick: number;
}

export interface PersonalityNote {
	note: string;
	noteDe: string;
	createdAtTick: number;
}

export type SignKind = "touch" | "echo" | "light" | "crack";

export interface Message {
	id: string;
	tick: number;
	text: string;
	textDe: string;
	sign?: { kind: SignKind; leftAtTick: number; foundAtTick: number | null; timesMetAgain?: number };
}

// Mirrors engine/src/persistence/conversation.ts: one message and everything that came of it.
export interface Exchange {
	id: string;
	tick: number;
	text: string;
	textDe: string;
	isThere: boolean;
	takenAtTick: number | null;
	sign: { kind: SignKind; leftAtTick: number | null; foundAtTick: number | null } | null;
	reaction: { tick: number; text: string; textDe: string } | null;
	metAgainAtTicks: number[];
	noticed: { tick: number; text: string; textDe: string } | null;
	failed: { outcome: string; outcomeDe: string } | null;
}

// Mirrors engine/src/persistence/cycleReview.ts
export type CycleEventType = "message" | "taken" | "sign" | "answered" | "unanswered";

export interface CycleReview {
	cycle: number;
	points: { tick: number; action: string; zoneId: string; needs: Record<string, number>; mood: number; energy: number }[];
	events: { tick: number; type: CycleEventType }[];
}

export interface Creation {
	id: string;
	zoneId: string;
	name: string;
	nameDe: string;
	form: string;
	formDe: string;
	createdAtTick: number;
	lastShapedAtTick: number;
	timesShaped: number;
	lastMetAtTick: number;
	vitality?: number;
}

export type CreationEventType = "created" | "shaped" | "met" | "dissolved" | "changed" | "faded";

// One moment in a creation's life, with the form it had right then.
export interface CreationLogEntry {
	creationId: string;
	type: CreationEventType;
	tick: number;
	zoneId: string;
	name: string;
	nameDe: string;
	form: string;
	formDe: string;
	reason: string;
	reasonDe: string;
}

export interface NoviState {
	name: string;
	tick: number;
	zoneId: string;
	needs: Record<NeedKey, number>;
	feelings: { mood: number; energy: number };
	personalityTraits: PersonalityTraits;
	shortTermMemory: MemoryEntry[];
	longTermMemory: LongTermMemory[];
	personality: PersonalityNote[];
	lastSleepAtTick: number;
	messages: Message[];
	messagesWrittenSinceLastSleep: number;
	lastSignAtTick: number | null;
	creations: Creation[];
	isAsleep: boolean;
	sleepUntilTick: number | null;
}
