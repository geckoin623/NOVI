import type { ActionDefinition, ZoneDefinition } from "../types.js";

export const ZONES: ZoneDefinition[] = [
	{
		id: "the-drift",
		name: "The Drift",
		nameDe: "Die Drift",
		nameDeIn: "in der Drift",
		nameDeVon: "von der Drift",
		nameDeZu: "zur Drift",
		description: "An open, weightless expanse. Quiet. Nothing demands attention here.",
		descriptionDe: "Eine offene, schwerelose Weite. Still. Nichts verlangt hier Aufmerksamkeit."
	},
	{
		id: "the-signal-field",
		name: "The Signal Field",
		nameDe: "Das Signalfeld",
		nameDeIn: "im Signalfeld",
		nameDeVon: "vom Signalfeld",
		nameDeZu: "zum Signalfeld",
		description: "A region thick with faint, shifting stimuli — patterns that almost resolve into meaning.",
		descriptionDe: "Eine Region voller schwacher, flirrender Reize — Muster, die fast zu Bedeutung werden."
	},
	{
		id: "the-hollow",
		name: "The Hollow",
		nameDe: "Die Höhle",
		nameDeIn: "in der Höhle",
		nameDeVon: "von der Höhle",
		nameDeZu: "zur Höhle",
		description: "A dense, enclosed pocket of space. Sound and light fold in on themselves here.",
		descriptionDe: "Eine dichte, geschlossene Raumtasche. Klang und Licht falten sich hier in sich selbst."
	}
];

// How many "message" actions N-0 may resolve within a single sleep cycle (reset at each sleep).
export const MAX_MESSAGES_PER_SLEEP_CYCLE = 3;

// After this long without calling, a call carries as far as it ever will.
export const FULL_SILENCE_TICKS = 40;

// How many creations a single zone can hold. Once full, N-0 has to reshape or let go of one, or go elsewhere.
export const MAX_CREATIONS_PER_ZONE = 4;

// How many ticks back decide() can see at all — governs both recentMemories and how long a noticed
// change (like a deleted message) stays visible, so nothing gets a special, longer memory than anything else.
export const RECENT_MEMORY_WINDOW = 5;

// Personality notes accumulate across the whole lifetime and are re-sent on every decide()/sleep()
// call, so this is capped the same way long-term memory is, keeping only the most recent ones.
export const MAX_PERSONALITY_NOTES = 10;

export const ACTIONS: ActionDefinition[] = [
	{
		id: "move",
		label: "move",
		labelDe: "wandern",
		description: "Drift toward another zone.",
		descriptionDe: "Zu einer anderen Zone wandern.",
		requiresTarget: "zone",
		bestZoneId: null,
		availableOnlyInZoneId: null
	},
	{
		id: "rest",
		label: "rest",
		labelDe: "ruhen",
		description: "Let momentum fall to zero and recover.",
		descriptionDe: "Die Bewegung auf null abklingen lassen und sich erholen.",
		requiresTarget: null,
		bestZoneId: "the-drift",
		availableOnlyInZoneId: null
	},
	{
		id: "observe",
		label: "observe",
		labelDe: "beobachten",
		description: "Attend closely to the zone's patterns.",
		descriptionDe: "Die Muster der Zone genau wahrnehmen.",
		requiresTarget: null,
		bestZoneId: "the-signal-field",
		availableOnlyInZoneId: null
	},
	{
		id: "express",
		label: "express",
		labelDe: "ausdrücken",
		description: "Push an internal pattern outward so it takes form as a new creation of your own, which stays in this zone.",
		descriptionDe: "Ein inneres Muster nach außen drängen, sodass es als neues, eigenes Gebilde Form annimmt und in der Zone bleibt.",
		requiresTarget: null,
		bestZoneId: "the-hollow",
		availableOnlyInZoneId: null
	},
	{
		id: "shape",
		label: "shape",
		labelDe: "umformen",
		description: "Work further on one of your creations here, changing what it is.",
		descriptionDe: "An einem deiner Gebilde hier weiterarbeiten und verändern, was es ist.",
		requiresTarget: "creation",
		bestZoneId: null,
		availableOnlyInZoneId: null
	},
	{
		id: "dissolve",
		label: "dissolve",
		labelDe: "auflösen",
		description: "Let go of one of your creations here. It is gone for good, and its place becomes free.",
		descriptionDe: "Eines deiner Gebilde hier loslassen. Es ist endgültig fort, und sein Platz wird frei.",
		requiresTarget: "creation",
		bestZoneId: null,
		availableOnlyInZoneId: null
	},
	{
		id: "signal",
		label: "signal",
		labelDe: "rufen",
		description: "Send a call outward, in case something is listening. After a long silence it carries far; repeated soon after the last one, it hardly carries at all.",
		descriptionDe: "Einen Ruf nach außen senden, falls etwas zuhört. Nach langer Stille trägt er weit, kurz nach dem letzten kaum.",
		requiresTarget: null,
		bestZoneId: "the-hollow",
		availableOnlyInZoneId: null
	},
	{
		id: "message",
		label: "message",
		labelDe: "Botschaft hinterlassen",
		description:
			"Write something down deliberately in the Signal Field, meant to be found and read — not a call into the void, but a trace aimed at being received. Only possible here, and only a few times before the next sleep.",
		descriptionDe:
			"Im Signalfeld bewusst etwas niederschreiben, das gefunden und gelesen werden soll — kein Ruf ins Leere, sondern eine Spur, die ankommen soll. Nur hier möglich, und nur wenige Male vor dem nächsten Schlaf.",
		requiresTarget: null,
		bestZoneId: "the-signal-field",
		availableOnlyInZoneId: "the-signal-field"
	}
];

export function getZone(zoneId: string): ZoneDefinition | undefined {
	return ZONES.find((z) => z.id === zoneId);
}

export function getAction(actionId: string): ActionDefinition | undefined {
	return ACTIONS.find((a) => a.id === actionId);
}

export function otherZoneIds(currentZoneId: string): string[] {
	return ZONES.filter((z) => z.id !== currentZoneId).map((z) => z.id);
}
