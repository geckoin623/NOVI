export type NeedKey = "rest" | "drift" | "expression" | "resonance";

export type PersonalityTraitKey = "curiosity" | "calm" | "expressiveness" | "sociability";

export type PersonalityTraits = Record<PersonalityTraitKey, number>;

export interface MemoryEntry {
	tick: number;
	timestamp: string;
	zoneId: string;
	action: string;
	target: string | null;
	reason: string;
	reasonDe: string;
	outcome: string;
	outcomeDe: string;
	moodDelta: number;
	needs: Record<NeedKey, number>;
	feelings: { mood: number; energy: number; boredom: number };
}

export interface LongTermMemory {
	summary: string;
	summaryDe: string;
	weight: number;
	createdAtTick: number;
	timestamp: string;
}

export interface PersonalityNote {
	note: string;
	noteDe: string;
	createdAtTick: number;
}

export interface Message {
	id: string;
	tick: number;
	timestamp: string;
	text: string;
	textDe: string;
}

export interface NoviState {
	name: string;
	tick: number;
	createdAt: string;
	lastTickAt: string | null;
	zoneId: string;
	needs: Record<NeedKey, number>;
	feelings: { mood: number; energy: number; boredom: number };
	personalityTraits: PersonalityTraits;
	shortTermMemory: MemoryEntry[];
	longTermMemory: LongTermMemory[];
	personality: PersonalityNote[];
	lastSleepAtTick: number;
	messages: Message[];
	isAsleep: boolean;
	sleepUntil: string | null;
}
