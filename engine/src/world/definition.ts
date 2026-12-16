import type { ActionDefinition, ZoneDefinition } from "../types.js";

export const ZONES: ZoneDefinition[] = [
	{
		id: "the-drift",
		name: "The Drift",
		description: "An open, weightless expanse. Quiet. Nothing demands attention here."
	},
	{
		id: "the-signal-field",
		name: "The Signal Field",
		description: "A region thick with faint, shifting stimuli — patterns that almost resolve into meaning."
	},
	{
		id: "the-hollow",
		name: "The Hollow",
		description: "A dense, enclosed pocket of space. Sound and light fold in on themselves here."
	}
];

export const ACTIONS: ActionDefinition[] = [
	{
		id: "move",
		label: "move",
		description: "Drift toward another zone.",
		requiresTarget: "zone",
		bestZoneId: null
	},
	{
		id: "rest",
		label: "rest",
		description: "Let momentum fall to zero and recover.",
		requiresTarget: null,
		bestZoneId: "the-drift"
	},
	{
		id: "observe",
		label: "observe",
		description: "Attend closely to the zone's patterns.",
		requiresTarget: null,
		bestZoneId: "the-signal-field"
	},
	{
		id: "express",
		label: "express",
		description: "Push an internal pattern outward, leaving a trace in the zone.",
		requiresTarget: null,
		bestZoneId: "the-hollow"
	},
	{
		id: "signal",
		label: "signal",
		description: "Send a call outward, in case something is listening.",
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
