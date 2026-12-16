export type NeedKey = "rest" | "drift" | "signal" | "resonance";

export interface MemoryEntry {
	tick: number;
	timestamp: string;
	zoneId: string;
	action: string;
	target: string | null;
	reason: string;
	outcome: string;
	moodDelta: number;
}

export interface LongTermMemory {
	summary: string;
	weight: number;
	createdAtTick: number;
}

export interface PersonalityNote {
	note: string;
	createdAtTick: number;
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
}
