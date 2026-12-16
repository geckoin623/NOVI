export type NeedKey = "rest" | "drift" | "expression" | "resonance";

export type Needs = Record<NeedKey, number>;

export type PersonalityTraitKey = "curiosity" | "calm" | "expressiveness" | "sociability";

export type PersonalityTraits = Record<PersonalityTraitKey, number>;

export interface Feelings {
	mood: number; // -1..1
	energy: number; // -1..1
	boredom: number; // 0..1, rises while repeating the same action in the same zone, resets on variety
}

export type ActionId = "move" | "rest" | "observe" | "express" | "signal" | "message" | "message-received";

export interface ActionDefinition {
	id: ActionId;
	label: string;
	labelDe: string;
	description: string;
	descriptionDe: string;
	requiresTarget: "zone" | null;
	bestZoneId: string | null; // zone where this action is most effective
	availableOnlyInZoneId: string | null; // zone this action is restricted to, if any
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

// Captured when a message is deleted from outside (the viewer), before it's removed from
// state.messages. Stays visible to decide() for a window of ticks (see NOTICE_LINGER_TICKS)
// rather than forcing a reaction on the very next one — N-0 may pick up on it whenever it wants to.
export interface PendingAcknowledgement {
	text: string;
	textDe: string;
	sinceTick: number;
}

export interface NoviState {
	name: string;
	tick: number;
	createdAt: string;
	lastTickAt: string | null;
	zoneId: string;
	needs: Needs;
	feelings: Feelings;
	personalityTraits: PersonalityTraits;
	shortTermMemory: MemoryEntry[];
	longTermMemory: LongTermMemory[];
	personality: PersonalityNote[];
	lastSleepAtTick: number;
	zoneTraces: Record<string, number>;
	messages: Message[];
	pendingAcknowledgements: PendingAcknowledgement[];
	// Counts only successfully written messages since the last sleep — unlike state.messages.length,
	// this never decreases when a message is deleted, so the quota can't be refilled by deletion.
	messagesWrittenSinceLastSleep: number;
	// While asleep, the tick loop is paused entirely (no decide()/sleep() calls) until sleepUntil passes.
	isAsleep: boolean;
	sleepUntil: string | null;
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
