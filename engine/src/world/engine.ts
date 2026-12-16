import type { ActionId, Needs, NoviState } from "../types.js";
import { ACTIONS, getAction, getZone, otherZoneIds } from "./definition.js";

export interface ResolvedAction {
	valid: boolean;
	outcome: string;
	outcomeDe: string;
	needsDelta: Partial<Needs>;
	moodDelta: number;
	energyDelta: number;
	newZoneId: string;
}

const ZONE_MATCH_MULTIPLIER = 1;
const ZONE_MISMATCH_MULTIPLIER = 0.4;

function zoneMultiplier(actionBestZoneId: string | null, currentZoneId: string): number {
	if (!actionBestZoneId) return 1;
	return actionBestZoneId === currentZoneId ? ZONE_MATCH_MULTIPLIER : ZONE_MISMATCH_MULTIPLIER;
}

export function availableActionsFor(zoneId: string): { id: ActionId; label: string; labelDe: string; description: string; descriptionDe: string; requiresTarget: boolean; validTargets: string[] | null }[] {
	return ACTIONS.map((a) => ({
		id: a.id,
		label: a.label,
		labelDe: a.labelDe,
		description: a.description,
		descriptionDe: a.descriptionDe,
		requiresTarget: a.requiresTarget !== null,
		validTargets: a.requiresTarget === "zone" ? otherZoneIds(zoneId) : null
	}));
}

export function resolveAction(state: NoviState, action: ActionId, target: string | null): ResolvedAction {
	const def = getAction(action);
	const currentZone = getZone(state.zoneId);

	if (!def || !currentZone) {
		return {
			valid: false,
			outcome: `The attempted action "${action}" does not correspond to anything real here. Nothing happens.`,
			outcomeDe: `Die versuchte Handlung "${action}" entspricht hier nichts Realem. Nichts geschieht.`,
			needsDelta: {},
			moodDelta: -0.05,
			energyDelta: 0,
			newZoneId: state.zoneId
		};
	}

	if (def.requiresTarget === "zone") {
		const validTargets = otherZoneIds(state.zoneId);
		if (!target || !validTargets.includes(target)) {
			return {
				valid: false,
				outcome: `An attempt to move toward "${target ?? "nowhere"}" fails — that place is not reachable from here.`,
				outcomeDe: `Ein Versuch, zu "${target ?? "nirgendwo"}" zu wandern, scheitert — dieser Ort ist von hier nicht erreichbar.`,
				needsDelta: {},
				moodDelta: -0.05,
				energyDelta: -0.05,
				newZoneId: state.zoneId
			};
		}
		const destination = getZone(target)!;
		return {
			valid: true,
			outcome: `Drifted from ${currentZone.name} into ${destination.name}.`,
			outcomeDe: `Von ${currentZone.nameDe} nach ${destination.nameDe} gewandert.`,
			needsDelta: { drift: -0.2 },
			moodDelta: 0.02,
			energyDelta: -0.15,
			newZoneId: destination.id
		};
	}

	const mult = zoneMultiplier(def.bestZoneId, state.zoneId);

	switch (action) {
		case "rest":
			return {
				valid: true,
				outcome: `Settled into stillness in ${currentZone.name}. Momentum fades.`,
				outcomeDe: `In ${currentZone.nameDe} zur Ruhe gekommen. Die Bewegung verebbt.`,
				needsDelta: { rest: -0.5 * mult },
				moodDelta: 0.05 * mult,
				energyDelta: 0.4 * mult,
				newZoneId: state.zoneId
			};
		case "observe":
			return {
				valid: true,
				outcome: `Attended closely to the patterns of ${currentZone.name}.`,
				outcomeDe: `Die Muster von ${currentZone.nameDe} genau wahrgenommen.`,
				needsDelta: { drift: -0.45 * mult },
				moodDelta: 0.08 * mult,
				energyDelta: -0.1,
				newZoneId: state.zoneId
			};
		case "express":
			return {
				valid: true,
				outcome: `Pushed an internal pattern outward, leaving a trace in ${currentZone.name}.`,
				outcomeDe: `Ein inneres Muster nach außen gedrängt und eine Spur in ${currentZone.nameDe} hinterlassen.`,
				needsDelta: { signal: -0.5 * mult },
				moodDelta: 0.12 * mult,
				energyDelta: -0.2,
				newZoneId: state.zoneId
			};
		case "signal":
			return {
				valid: true,
				outcome: `Sent a call outward from ${currentZone.name}. No response came back.`,
				outcomeDe: `Einen Ruf von ${currentZone.nameDe} nach außen gesendet. Keine Antwort kam zurück.`,
				needsDelta: { resonance: -0.2 * mult },
				moodDelta: -0.15,
				energyDelta: -0.15,
				newZoneId: state.zoneId
			};
		default:
			return {
				valid: false,
				outcome: `Nothing happens.`,
				outcomeDe: `Nichts geschieht.`,
				needsDelta: {},
				moodDelta: 0,
				energyDelta: 0,
				newZoneId: state.zoneId
			};
	}
}
