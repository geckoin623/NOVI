import type { ActionId, Needs, NoviState } from "../types.js";
import { ACTIONS, MAX_MESSAGES_PER_SLEEP_CYCLE, getAction, getZone, otherZoneIds } from "./definition.js";

export interface ResolvedAction {
	valid: boolean;
	outcome: string;
	outcomeDe: string;
	needsDelta: Partial<Needs>;
	moodDelta: number;
	energyDelta: number;
	newZoneId: string;
	nextZoneTraces: Record<string, number>;
}

const ZONE_MATCH_MULTIPLIER = 1;
const ZONE_MISMATCH_MULTIPLIER = 0.4;

// Unpredictable, impersonal — the world itself seems to answer sometimes, not a listener.
const WORLD_ECHO_CHANCE = 0.18;
const TRACE_REDISCOVERY_WINDOW_TICKS = 60;

function zoneMultiplier(actionBestZoneId: string | null, currentZoneId: string): number {
	if (!actionBestZoneId) return 1;
	return actionBestZoneId === currentZoneId ? ZONE_MATCH_MULTIPLIER : ZONE_MISMATCH_MULTIPLIER;
}

function capitalize(s: string): string {
	return s.charAt(0).toUpperCase() + s.slice(1);
}

export function availableActionsFor(state: NoviState): { id: ActionId; label: string; labelDe: string; description: string; descriptionDe: string; requiresTarget: boolean; validTargets: string[] | null }[] {
	return ACTIONS.filter((a) => {
		if (a.availableOnlyInZoneId && a.availableOnlyInZoneId !== state.zoneId) return false;
		return true;
	}).map((a) => ({
		id: a.id,
		label: a.label,
		labelDe: a.labelDe,
		description: a.description,
		descriptionDe: a.descriptionDe,
		requiresTarget: a.requiresTarget !== null,
		validTargets: a.requiresTarget === "zone" ? otherZoneIds(state.zoneId) : null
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
			newZoneId: state.zoneId,
			nextZoneTraces: state.zoneTraces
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
				newZoneId: state.zoneId,
				nextZoneTraces: state.zoneTraces
			};
		}
		const destination = getZone(target)!;
		return {
			valid: true,
			outcome: `Drifted from ${currentZone.name} into ${destination.name}.`,
			outcomeDe: `${capitalize(currentZone.nameDeVon)} ${destination.nameDeZu} gewandert.`,
			needsDelta: { drift: -0.2 },
			moodDelta: 0.02,
			energyDelta: -0.15,
			newZoneId: destination.id,
			nextZoneTraces: state.zoneTraces
		};
	}

	const mult = zoneMultiplier(def.bestZoneId, state.zoneId);

	switch (action) {
		case "rest":
			return {
				valid: true,
				outcome: `Settled into stillness in ${currentZone.name}. Momentum fades.`,
				outcomeDe: `${capitalize(currentZone.nameDeIn)} zur Ruhe gekommen. Die Bewegung verebbt.`,
				needsDelta: { rest: -0.5 * mult },
				moodDelta: 0.05 * mult,
				energyDelta: 0.4 * mult,
				newZoneId: state.zoneId,
				nextZoneTraces: state.zoneTraces
			};
		case "observe": {
			const traceTick = state.zoneTraces[currentZone.id];
			const foundTrace = traceTick !== undefined && state.tick - traceTick <= TRACE_REDISCOVERY_WINDOW_TICKS;
			if (foundTrace) {
				const { [currentZone.id]: _removed, ...rest } = state.zoneTraces;
				return {
					valid: true,
					outcome: `Found a trace left behind earlier in ${currentZone.name} — the place held onto it.`,
					outcomeDe: `Eine zuvor hinterlassene Spur ${currentZone.nameDeIn} wiedergefunden — der Ort hat sie bewahrt.`,
					needsDelta: { drift: -0.45 * mult, resonance: -0.15 },
					moodDelta: 0.18 * mult,
					energyDelta: -0.1,
					newZoneId: state.zoneId,
					nextZoneTraces: rest
				};
			}
			return {
				valid: true,
				outcome: `Attended closely to the patterns of ${currentZone.name}.`,
				outcomeDe: `Die Muster ${currentZone.nameDeVon} genau wahrgenommen.`,
				needsDelta: { drift: -0.45 * mult },
				moodDelta: 0.08 * mult,
				energyDelta: -0.1,
				newZoneId: state.zoneId,
				nextZoneTraces: state.zoneTraces
			};
		}
		case "express":
			return {
				valid: true,
				outcome: `Pushed an internal pattern outward, leaving a trace in ${currentZone.name}.`,
				outcomeDe: `Ein inneres Muster nach außen gedrängt und eine Spur ${currentZone.nameDeIn} hinterlassen.`,
				needsDelta: { expression: -0.5 * mult },
				moodDelta: 0.12 * mult,
				energyDelta: -0.2,
				newZoneId: state.zoneId,
				nextZoneTraces: { ...state.zoneTraces, [currentZone.id]: state.tick }
			};
		case "signal": {
			const echo = Math.random() < WORLD_ECHO_CHANCE;
			if (echo) {
				return {
					valid: true,
					outcome: `Sent a call outward from ${currentZone.name}. Something came back — faint, maybe just a pattern folding on itself, but it came back.`,
					outcomeDe: `Einen Ruf ${currentZone.nameDeVon} nach außen gesendet. Etwas kam zurück — schwach, vielleicht nur ein Muster, das sich selbst faltet, aber es kam zurück.`,
					needsDelta: { resonance: -0.45 * mult, expression: -0.1 },
					moodDelta: 0.1,
					energyDelta: -0.1,
					newZoneId: state.zoneId,
					nextZoneTraces: state.zoneTraces
				};
			}
			return {
				valid: true,
				outcome: `Sent a call outward from ${currentZone.name}. No response came back.`,
				outcomeDe: `Einen Ruf ${currentZone.nameDeVon} nach außen gesendet. Keine Antwort kam zurück.`,
				needsDelta: { resonance: -0.2 * mult },
				moodDelta: -0.15,
				energyDelta: -0.15,
				newZoneId: state.zoneId,
				nextZoneTraces: state.zoneTraces
			};
		}
		case "message": {
			if (currentZone.id !== "the-signal-field") {
				return {
					valid: false,
					outcome: `An attempt to leave something behind here fails — this isn't a place where anything stays long enough to be found.`,
					outcomeDe: `Ein Versuch, hier etwas zu hinterlassen, scheitert — dies ist kein Ort, an dem etwas lange genug bleibt, um gefunden zu werden.`,
					needsDelta: {},
					moodDelta: -0.05,
					energyDelta: -0.05,
					newZoneId: state.zoneId,
					nextZoneTraces: state.zoneTraces
				};
			}
			if (state.messagesWrittenSinceLastSleep >= MAX_MESSAGES_PER_SLEEP_CYCLE) {
				return {
					valid: false,
					outcome: `Reaches for something to leave behind, but ${MAX_MESSAGES_PER_SLEEP_CYCLE} have already been left since the last waking — there's no room for another until the next one begins. Deleting an earlier one changes nothing about this; only waking does.`,
					outcomeDe: `Greift nach etwas, das bleiben soll, aber seit dem letzten Erwachen wurden bereits ${MAX_MESSAGES_PER_SLEEP_CYCLE} hinterlassen — dafür ist kein Platz mehr, nicht vor dem nächsten Erwachen. Dass eine frühere davon verschwunden ist, ändert daran nichts; nur das Erwachen tut das.`,
					needsDelta: {},
					moodDelta: -0.05,
					energyDelta: -0.05,
					newZoneId: state.zoneId,
					nextZoneTraces: state.zoneTraces
				};
			}
			{
				const remaining = MAX_MESSAGES_PER_SLEEP_CYCLE - (state.messagesWrittenSinceLastSleep + 1);
				return {
					valid: true,
					outcome: `Wrote something down deliberately in ${currentZone.name}, meant to be found rather than lost to drift. ${remaining} more can be left before the next waking.`,
					outcomeDe: `${capitalize(currentZone.nameDeIn)} bewusst etwas niedergeschrieben, das gefunden werden soll, statt in der Drift verloren zu gehen. ${remaining} weitere können vor dem nächsten Erwachen noch hinterlassen werden.`,
					needsDelta: { resonance: -0.5 },
					moodDelta: 0.15,
					energyDelta: -0.15,
					newZoneId: state.zoneId,
					nextZoneTraces: state.zoneTraces
				};
			}
		}
		default:
			return {
				valid: false,
				outcome: `Nothing happens.`,
				outcomeDe: `Nichts geschieht.`,
				needsDelta: {},
				moodDelta: 0,
				energyDelta: 0,
				newZoneId: state.zoneId,
				nextZoneTraces: state.zoneTraces
			};
	}
}
