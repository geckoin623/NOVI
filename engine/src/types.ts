export type NeedKey = "rest" | "variety" | "expression" | "resonance";

export type Needs = Record<NeedKey, number>;

// What eases the need for variety is how fresh something is, not what it is or where it happens.
export type PlaceBoundNeed = Exclude<NeedKey, "variety">;

export type PersonalityTraitKey = "curiosity" | "calm" | "expressiveness" | "sociability";

export type PersonalityTraits = Record<PersonalityTraitKey, number>;

export interface Feelings {
	mood: number; // -1..1
	energy: number; // -1..1
}

export type ActionId = "move" | "rest" | "observe" | "express" | "signal" | "message" | "shape" | "dissolve" | "message-received";

export interface ActionDefinition {
	id: ActionId;
	label: string;
	labelDe: string;
	description: string;
	descriptionDe: string;
	requiresTarget: "zone" | "creation" | null;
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
	zoneId: string;
	action: ActionId;
	target: string | null;
	reason: string;
	reasonDe: string;
	outcome: string;
	outcomeDe: string;
	moodDelta: number;
	// How N-0 was once the action had taken effect.
	needs: Needs;
	feelings: Feelings;
	// How N-0 was while choosing the action; missing in entries from before this was kept.
	whenChoosing?: { needs: Needs; feelings: Feelings };
	// Taken messages that were in N-0's mind for the first time while choosing this action. For the viewer
	// only: the prompts pick their fields from a memory one by one and never pass this on.
	noticedTakings?: { text: string; textDe: string }[];
}

// What one action actually did to N-0, once. null where a limit was hit, so the full effect couldn't show:
// expressing with almost no need for it eases almost nothing, which says nothing about how well it works.
export interface ExperienceSample {
	energyDelta: number | null;
	moodDelta: number;
	needsDelta: Record<PlaceBoundNeed, number | null>;
}

// Keyed by "action:zoneId", newest last.
export type Experience = Record<string, ExperienceSample[]>;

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

// Left beside a message from outside (the viewer). N-0 knows nothing of it until it comes upon it.
export interface Sign {
	kind: SignKind;
	leftAtTick: number;
	foundAtTick: number | null;
	// Finding it isn't the end: N-0 can come upon it again, though it fades a little each time.
	lastMetAtTick?: number;
	timesMetAgain?: number;
}

export interface Message {
	id: string;
	tick: number;
	text: string;
	textDe: string;
	sign?: Sign;
}

// Something N-0 made by expressing itself: it stays in its zone until N-0 dissolves it or it fades away.
export interface Creation {
	id: string;
	zoneId: string;
	name: string;
	nameDe: string;
	form: string; // what it is like, in N-0's own words, or as the world has changed it since
	formDe: string;
	createdAtTick: number;
	lastShapedAtTick: number;
	timesShaped: number;
	lastMetAtTick: number; // last time N-0 made, reshaped or came upon it
	// 1 while tended, falling each cycle N-0 leaves it untouched; at 0 it is gone (world/change.ts).
	vitality: number;
	// The world changed it while N-0 wasn't attending to it, and N-0 hasn't come upon it since.
	changedSinceMet?: boolean;
}

// A creation that faded away on its own. N-0 still remembers it where it was, until it comes upon the empty place.
export interface FadedCreation {
	id: string;
	zoneId: string;
	name: string;
	nameDe: string;
	fadedAtTick: number;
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

export type CreationContent = Pick<Creation, "name" | "nameDe" | "form" | "formDe">;

// Captured when a message is deleted from outside (the viewer), before it's removed from
// state.messages. Stays visible to decide() for a window of ticks (see NOTICE_LINGER_TICKS)
// rather than forcing a reaction on the very next one — N-0 may pick up on it whenever it wants to.
export interface PendingAcknowledgement {
	text: string;
	textDe: string;
	sinceTick: number;
	// Set once a decision has been made with it in mind.
	noticed?: boolean;
}

export interface NoviState {
	name: string;
	tick: number;
	zoneId: string;
	needs: Needs;
	feelings: Feelings;
	personalityTraits: PersonalityTraits;
	shortTermMemory: MemoryEntry[];
	experience: Experience;
	longTermMemory: LongTermMemory[];
	personality: PersonalityNote[];
	lastSleepAtTick: number;
	creations: Creation[];
	fadedAway: FadedCreation[];
	messages: Message[];
	pendingAcknowledgements: PendingAcknowledgement[];
	// Counts only successfully written messages since the last sleep — unlike state.messages.length,
	// this never decreases when a message is deleted, so the quota can't be refilled by deletion.
	messagesWrittenSinceLastSleep: number;
	// Kept apart from the messages, so deleting one can't free up another sign in the same cycle.
	lastSignAtTick: number | null;
	// When N-0 last called outward: the longer ago, the likelier something comes back.
	lastCallAtTick: number | null;
	// While asleep, ticks still count (Novi time passes) but nothing else happens until sleepUntilTick is reached.
	isAsleep: boolean;
	sleepUntilTick: number | null;
}

export interface DecideResult {
	action: ActionId;
	target: string | null;
	reason: string;
	reasonDe: string;
	creation: CreationContent | null; // only for "express" and "shape"
}

export interface SleepResult {
	promotedSummaries: { summary: string; summaryDe: string }[];
	personalityNote: { note: string; noteDe: string } | null;
}
