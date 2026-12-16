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

export const ACTIONS: ActionDefinition[] = [
	{
		id: "move",
		label: "move",
		labelDe: "wandern",
		description: "Drift toward another zone.",
		descriptionDe: "Zu einer anderen Zone wandern.",
		requiresTarget: "zone",
		bestZoneId: null
	},
	{
		id: "rest",
		label: "rest",
		labelDe: "ruhen",
		description: "Let momentum fall to zero and recover.",
		descriptionDe: "Die Bewegung auf null abklingen lassen und sich erholen.",
		requiresTarget: null,
		bestZoneId: "the-drift"
	},
	{
		id: "observe",
		label: "observe",
		labelDe: "beobachten",
		description: "Attend closely to the zone's patterns.",
		descriptionDe: "Die Muster der Zone genau wahrnehmen.",
		requiresTarget: null,
		bestZoneId: "the-signal-field"
	},
	{
		id: "express",
		label: "express",
		labelDe: "ausdrücken",
		description: "Push an internal pattern outward, leaving a trace in the zone.",
		descriptionDe: "Ein inneres Muster nach außen drängen und eine Spur in der Zone hinterlassen.",
		requiresTarget: null,
		bestZoneId: "the-hollow"
	},
	{
		id: "signal",
		label: "signal",
		labelDe: "rufen",
		description: "Send a call outward, in case something is listening.",
		descriptionDe: "Einen Ruf nach außen senden, falls etwas zuhört.",
		requiresTarget: null,
		bestZoneId: "the-hollow"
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
