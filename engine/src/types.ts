export type NeedKey = "rest" | "drift" | "expression" | "resonance";

export type Needs = Record<NeedKey, number>;

export interface Feelings {
	mood: number; // -1..1
	energy: number; // -1..1
}

export type ActionId = "move" | "rest" | "observe" | "express" | "signal";

export interface ActionDefinition {
	id: ActionId;
	label: string;
	labelDe: string;
	description: string;
	descriptionDe: string;
	requiresTarget: "zone" | null;
	bestZoneId: string | null; // zone where this action is most effective
}

export interface ZoneDefinition {
	id: string;
	name: string;
	nameDe: string;
	nameDeIn: string; // "in der Drift" / "im Signalfeld" / "in der Höhle"
	nameDeVon: string; // "von der Drift" / "vom Signalfeld" / "von der Höhle"
	nameDeZu: string; // "zur Drift" / "zum Signalfeld" / "zur Höhle"
	description: string;
	descriptionDe: string;
}

export interface MemoryEntry {
	tick: number;
	timestamp: string;
	zoneId: string;
	action: ActionId;
	target: string | null;
	reason: string;
	reasonDe: string;
	outcome: string;
	outcomeDe: string;
	moodDelta: number;
	needs: Needs;
	feelings: Feelings;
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
	zoneTraces: Record<string, number>;
}

export interface DecideResult {
	action: ActionId;
	target: string | null;
	reason: string;
	reasonDe: string;
}

export interface SleepResult {
	promotedSummaries: { summary: string; summaryDe: string }[];
	personalityNote: { note: string; noteDe: string } | null;
}
