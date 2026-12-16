export type NeedKey = "rest" | "drift" | "signal" | "resonance";

export type Needs = Record<NeedKey, number>;

export interface Feelings {
	mood: number; // -1..1
	energy: number; // -1..1
}

export type ActionId = "move" | "rest" | "observe" | "express" | "signal";

export interface ActionDefinition {
	id: ActionId;
	label: string;
	description: string;
	requiresTarget: "zone" | null;
	bestZoneId: string | null; // zone where this action is most effective
}

export interface ZoneDefinition {
	id: string;
	name: string;
	description: string;
}

export interface MemoryEntry {
	tick: number;
	timestamp: string;
	zoneId: string;
	action: ActionId;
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
	needs: Needs;
	feelings: Feelings;
	shortTermMemory: MemoryEntry[];
	longTermMemory: LongTermMemory[];
	personality: PersonalityNote[];
	lastSleepAtTick: number;
}

export interface DecideResult {
	action: ActionId;
	target: string | null;
	reason: string;
}

export interface SleepResult {
	promotedSummaries: string[];
	personalityNote: string | null;
}
