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
	contact?: "from-n0" | "to-n0"; // a moment between N-0 and you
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
}

export type CreationEventType = "created" | "shaped" | "met" | "dissolved";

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
