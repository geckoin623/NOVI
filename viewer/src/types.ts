export type NeedKey = "rest" | "drift" | "expression" | "resonance";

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
	feelings: { mood: number; energy: number };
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
	feelings: { mood: number; energy: number };
	shortTermMemory: MemoryEntry[];
	longTermMemory: LongTermMemory[];
	personality: PersonalityNote[];
	lastSleepAtTick: number;
	messages: Message[];
	isAsleep: boolean;
	sleepUntil: string | null;
}
