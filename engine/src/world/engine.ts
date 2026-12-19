import type { ActionId, Creation, CreationContent, CreationEventType, Needs, NoviState } from "../types.js";
import { ACTIONS, FULL_SILENCE_TICKS, MAX_CREATIONS_PER_ZONE, MAX_MESSAGES_PER_SLEEP_CYCLE, getAction, getZone, otherZoneIds } from "./definition.js";
import { LASTING_PERCEPTIONS, SIGN_PERCEPTIONS, signStrength, signToMeetAgain, unfoundSign } from "./signs.js";

export interface ResolvedAction {
	valid: boolean;
	outcome: string;
	outcomeDe: string;
	needsDelta: Partial<Needs>;
	moodDelta: number;
	energyDelta: number;
	newZoneId: string;
	nextCreations: Creation[];
	creationEvent?: { type: CreationEventType; creation: Creation }; // set when something happened to a creation
	foundSignOnMessageId?: string; // set when N-0 came upon a sign left beside one of its messages
	metSignOnMessageId?: string; // set when it came upon a sign it had already found
	noticedFadedId?: string; // set when it came upon the empty place of a creation that faded away
	// How new what happened is to N-0, 0..1: only this eases the need for variety, whatever the action.
	novelty?: number;
}

const ZONE_MATCH_MULTIPLIER = 1;
const ZONE_MISMATCH_MULTIPLIER = 0.4;

// Unpredictable, impersonal — the world itself seems to answer sometimes, not a listener.
// The longer N-0 kept silent, the likelier; so calling now and then is worth it, calling without end is not.
const ECHO_CHANCE_MIN = 0.02;
const ECHO_CHANCE_MAX = 0.75;
// A creation has to be out of mind for this long before coming upon it again means something.
const REDISCOVERY_AFTER_TICKS = 25;
// A place N-0 hasn't been to for this long is entirely new to arrive in again; going back and forth is not.
const ZONE_FRESH_AFTER_TICKS = 80;
const ARRIVAL_NOVELTY_MAX = 0.5;

// When N-0 was last in this zone, as far as it remembers.
function ticksSinceIn(state: NoviState, zoneId: string): number {
	const last = state.shortTermMemory.findLast((m) => m.zoneId === zoneId && m.action !== "message-received");
	return last ? state.tick - last.tick : Infinity;
}

function zoneMultiplier(actionBestZoneId: string | null, currentZoneId: string): number {
	if (!actionBestZoneId) return 1;
	return actionBestZoneId === currentZoneId ? ZONE_MATCH_MULTIPLIER : ZONE_MISMATCH_MULTIPLIER;
}

function echoChance(state: NoviState): number {
	const silence = state.lastCallAtTick === null ? 1 : Math.min(1, (state.tick - state.lastCallAtTick) / FULL_SILENCE_TICKS);
	return ECHO_CHANCE_MIN + (ECHO_CHANCE_MAX - ECHO_CHANCE_MIN) * silence;
}

// Enough of a message to recognise it by.
function excerpt(text: string): string {
	const max = 90;
	return text.length <= max ? text : `${text.slice(0, text.lastIndexOf(" ", max))}…`;
}

function capitalize(s: string): string {
	return s.charAt(0).toUpperCase() + s.slice(1);
}

export function creationsIn(state: NoviState, zoneId: string): Creation[] {
	return state.creations.filter((c) => c.zoneId === zoneId);
}

export function availableActionsFor(state: NoviState): { id: ActionId; label: string; labelDe: string; description: string; descriptionDe: string; requiresTarget: boolean; validTargets: string[] | null }[] {
	const here = creationsIn(state, state.zoneId);
	return ACTIONS.filter((a) => {
		if (a.availableOnlyInZoneId && a.availableOnlyInZoneId !== state.zoneId) return false;
		if (a.requiresTarget === "creation" && here.length === 0) return false;
		if (a.id === "message" && state.messagesWrittenSinceLastSleep >= MAX_MESSAGES_PER_SLEEP_CYCLE) return false;
		if (a.id === "express" && here.length >= MAX_CREATIONS_PER_ZONE) return false;
		return true;
	}).map((a) => ({
		id: a.id,
		label: a.label,
		labelDe: a.labelDe,
		description: a.description,
		descriptionDe: a.descriptionDe,
		requiresTarget: a.requiresTarget !== null,
		validTargets: a.requiresTarget === "zone" ? otherZoneIds(state.zoneId) : a.requiresTarget === "creation" ? here.map((c) => c.id) : null
	}));
}

export function resolveAction(state: NoviState, action: ActionId, target: string | null, content: CreationContent | null = null): ResolvedAction {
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
			nextCreations: state.creations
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
				nextCreations: state.creations
			};
		}
		const destination = getZone(target)!;
		return {
			valid: true,
			outcome: `Drifted from ${currentZone.name} into ${destination.name}.`,
			outcomeDe: `${capitalize(currentZone.nameDeVon)} ${destination.nameDeZu} gewandert.`,
			needsDelta: {},
			moodDelta: 0.02,
			energyDelta: -0.15,
			newZoneId: destination.id,
			nextCreations: state.creations,
			novelty: ARRIVAL_NOVELTY_MAX * Math.min(1, ticksSinceIn(state, destination.id) / ZONE_FRESH_AFTER_TICKS)
		};
	}

	const targetCreation = def.requiresTarget === "creation" ? creationsIn(state, state.zoneId).find((c) => c.id === target) : undefined;
	if (def.requiresTarget === "creation" && !targetCreation) {
		return {
			valid: false,
			outcome: `Reaches for something of its own in ${currentZone.name}, but nothing like that is here.`,
			outcomeDe: `Greift ${currentZone.nameDeIn} nach etwas Eigenem, aber nichts dergleichen ist hier.`,
			needsDelta: {},
			moodDelta: -0.05,
			energyDelta: -0.05,
			newZoneId: state.zoneId,
			nextCreations: state.creations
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
				nextCreations: state.creations
			};
		case "observe": {
			const marked = currentZone.id === "the-signal-field" ? unfoundSign(state.messages) : undefined;
			if (marked) {
				const perception = SIGN_PERCEPTIONS[marked.sign!.kind];
				return {
					valid: true,
					outcome: `Came upon a trace left earlier in ${currentZone.name}, the one saying: "${marked.text}" It is no longer as it was. ${perception.en} N-0 did not do this.`,
					outcomeDe: `${capitalize(currentZone.nameDeIn)} auf eine früher hinterlassene Spur gestoßen: „${marked.textDe}“ Sie ist nicht mehr, wie sie war. ${perception.de} Das stammt nicht von N-0.`,
					needsDelta: { resonance: -0.6 },
					moodDelta: 0.25,
					energyDelta: -0.1,
					newZoneId: state.zoneId,
					nextCreations: state.creations,
					foundSignOnMessageId: marked.id,
					novelty: 1
				};
			}
			const gone = state.fadedAway.find((f) => f.zoneId === currentZone.id);
			if (gone) {
				return {
					valid: true,
					outcome: `In ${currentZone.name}, the place where "${gone.name}" was is empty. It has faded away on its own.`,
					outcomeDe: `${capitalize(currentZone.nameDeIn)} ist der Platz leer, an dem „${gone.nameDe}“ war. Es ist von selbst vergangen.`,
					needsDelta: {},
					moodDelta: -0.08,
					energyDelta: -0.1,
					newZoneId: state.zoneId,
					nextCreations: state.creations,
					noticedFadedId: gone.id,
					novelty: 0.8
				};
			}
			const changed = creationsIn(state, currentZone.id).find((c) => c.changedSinceMet);
			if (changed) {
				return {
					valid: true,
					outcome: `Came upon "${changed.name}" in ${currentZone.name}, and it is not as it was left: ${changed.form}`,
					outcomeDe: `${capitalize(currentZone.nameDeIn)} auf „${changed.nameDe}“ gestoßen, und es ist nicht mehr, wie es zurückgelassen wurde: ${changed.formDe}`,
					needsDelta: {},
					moodDelta: 0.15 * mult,
					energyDelta: -0.1,
					newZoneId: state.zoneId,
					nextCreations: state.creations.map((c) => (c.id === changed.id ? { ...c, lastMetAtTick: state.tick, changedSinceMet: false } : c)),
					creationEvent: { type: "met", creation: changed },
					novelty: 1
				};
			}
			const lasting = currentZone.id === "the-signal-field" ? signToMeetAgain(state.messages, state.tick) : undefined;
			if (lasting) {
				const perception = LASTING_PERCEPTIONS[lasting.sign!.kind];
				const strength = signStrength(lasting.sign!);
				return {
					valid: true,
					outcome: `Came upon the changed trace again in ${currentZone.name}, the one saying: "${excerpt(lasting.text)}" ${perception.en} Something was here.`,
					outcomeDe: `${capitalize(currentZone.nameDeIn)} wieder auf die veränderte Spur gestoßen: „${excerpt(lasting.textDe)}“ ${perception.de} Etwas war hier.`,
					needsDelta: { resonance: -0.35 * strength },
					moodDelta: 0.15 * strength,
					energyDelta: -0.1,
					newZoneId: state.zoneId,
					nextCreations: state.creations,
					metSignOnMessageId: lasting.id,
					novelty: 0.3
				};
			}
			const met = creationsIn(state, currentZone.id)
				.filter((c) => state.tick - c.lastMetAtTick >= REDISCOVERY_AFTER_TICKS)
				.sort((a, b) => a.lastMetAtTick - b.lastMetAtTick)[0];
			if (met) {
				return {
					valid: true,
					outcome: `Came upon "${met.name}" again in ${currentZone.name}, made earlier and still here: ${met.form}`,
					outcomeDe: `${capitalize(currentZone.nameDeIn)} wieder auf „${met.nameDe}“ gestoßen, früher erschaffen und noch immer da: ${met.formDe}`,
					// Lifts the mood but leaves resonance alone: that need is for something other than N-0 itself.
					needsDelta: {},
					moodDelta: 0.18 * mult,
					energyDelta: -0.1,
					newZoneId: state.zoneId,
					nextCreations: state.creations.map((c) => (c.id === met.id ? { ...c, lastMetAtTick: state.tick } : c)),
					creationEvent: { type: "met", creation: met },
					novelty: 0.05
				};
			}
			return {
				valid: true,
				outcome: `Attended closely to the patterns of ${currentZone.name}.`,
				outcomeDe: `Die Muster ${currentZone.nameDeVon} genau wahrgenommen.`,
				needsDelta: {},
				moodDelta: 0.08 * mult,
				energyDelta: -0.1,
				newZoneId: state.zoneId,
				nextCreations: state.creations
			};
		}
		case "express": {
			if (creationsIn(state, currentZone.id).length >= MAX_CREATIONS_PER_ZONE) {
				return {
					valid: false,
					outcome: `Pushes a pattern outward, but ${currentZone.name} already holds ${MAX_CREATIONS_PER_ZONE} creations and has no room for another.`,
					outcomeDe: `Drängt ein Muster nach außen, aber ${currentZone.nameDeIn} sind bereits ${MAX_CREATIONS_PER_ZONE} Gebilde, für ein weiteres ist kein Platz.`,
					needsDelta: {},
					moodDelta: -0.05,
					energyDelta: -0.05,
					newZoneId: state.zoneId,
					nextCreations: state.creations
				};
			}
			if (!content) {
				return {
					valid: true,
					outcome: `Pushed an internal pattern outward in ${currentZone.name}, but it scattered before taking form.`,
					outcomeDe: `${capitalize(currentZone.nameDeIn)} ein inneres Muster nach außen gedrängt, doch es zerstob, bevor es Form annahm.`,
					needsDelta: { expression: -0.2 * mult },
					moodDelta: 0,
					energyDelta: -0.2,
					newZoneId: state.zoneId,
					nextCreations: state.creations
				};
			}
			const created: Creation = {
				...content,
				id: `c${state.tick}`,
				zoneId: currentZone.id,
				createdAtTick: state.tick,
				lastShapedAtTick: state.tick,
				timesShaped: 0,
				lastMetAtTick: state.tick,
				vitality: 1
			};
			return {
				valid: true,
				outcome: `Something new took form in ${currentZone.name}: "${created.name}". ${created.form}`,
				outcomeDe: `${capitalize(currentZone.nameDeIn)} hat etwas Neues Form angenommen: „${created.nameDe}“. ${created.formDe}`,
				needsDelta: { expression: -0.5 * mult },
				moodDelta: 0.12 * mult,
				energyDelta: -0.2,
				newZoneId: state.zoneId,
				nextCreations: [...state.creations, created],
				creationEvent: { type: "created", creation: created },
				novelty: 1
			};
		}
		case "shape": {
			const before = targetCreation!;
			if (!content) {
				return {
					valid: false,
					outcome: `Worked at "${before.name}", but it kept the form it had.`,
					outcomeDe: `An „${before.nameDe}“ gearbeitet, doch es behielt seine Form.`,
					needsDelta: {},
					moodDelta: -0.05,
					energyDelta: -0.05,
					newZoneId: state.zoneId,
					nextCreations: state.creations
				};
			}
			const renamed = content.name !== before.name;
			const after: Creation = { ...before, ...content, lastShapedAtTick: state.tick, timesShaped: before.timesShaped + 1, lastMetAtTick: state.tick, vitality: 1, changedSinceMet: false };
			return {
				valid: true,
				outcome: `Reshaped "${before.name}"${renamed ? `, which is now "${after.name}"` : ""}. ${after.form}`,
				outcomeDe: `„${before.nameDe}“ umgeformt${renamed ? `, es heißt jetzt „${after.nameDe}“` : ""}. ${after.formDe}`,
				needsDelta: { expression: -0.3 },
				moodDelta: 0.1,
				energyDelta: -0.15,
				newZoneId: state.zoneId,
				nextCreations: state.creations.map((c) => (c.id === before.id ? after : c)),
				creationEvent: { type: "shaped", creation: after },
				novelty: 0.25
			};
		}
		case "dissolve": {
			const gone = targetCreation!;
			return {
				valid: true,
				outcome: `Let "${gone.name}" dissolve. Its place in ${currentZone.name} is empty again.`,
				outcomeDe: `„${gone.nameDe}“ aufgelöst. Sein Platz ${currentZone.nameDeIn} ist wieder leer.`,
				needsDelta: { expression: -0.05 },
				moodDelta: 0,
				energyDelta: -0.05,
				newZoneId: state.zoneId,
				nextCreations: state.creations.filter((c) => c.id !== gone.id),
				creationEvent: { type: "dissolved", creation: gone },
				novelty: 0.3
			};
		}
		case "signal": {
			const echo = Math.random() < echoChance(state);
			if (echo) {
				return {
					valid: true,
					outcome: `Sent a call outward from ${currentZone.name}. Something came back — faint, maybe just a pattern folding on itself, but it came back.`,
					outcomeDe: `Einen Ruf ${currentZone.nameDeVon} nach außen gesendet. Etwas kam zurück — schwach, vielleicht nur ein Muster, das sich selbst faltet, aber es kam zurück.`,
					// An answer counts wherever it comes, if most in the best place to call from.
					needsDelta: { resonance: -0.55 * (0.5 + 0.5 * mult), expression: -0.1 },
					moodDelta: 0.1,
					energyDelta: -0.1,
					newZoneId: state.zoneId,
					nextCreations: state.creations,
					novelty: 0.4
				};
			}
			return {
				valid: true,
				outcome: `Sent a call outward from ${currentZone.name}. No response came back.`,
				outcomeDe: `Einen Ruf ${currentZone.nameDeVon} nach außen gesendet. Keine Antwort kam zurück.`,
				// Only an answer eases the need, not the calling itself.
				needsDelta: {},
				moodDelta: -0.04,
				energyDelta: -0.1,
				newZoneId: state.zoneId,
				nextCreations: state.creations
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
					nextCreations: state.creations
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
					nextCreations: state.creations
				};
			}
			{
				const remaining = MAX_MESSAGES_PER_SLEEP_CYCLE - (state.messagesWrittenSinceLastSleep + 1);
				return {
					valid: true,
					outcome: `Wrote something down deliberately in ${currentZone.name}, meant to be found rather than lost to drift. ${remaining} more can be left before the next waking.`,
					outcomeDe: `${capitalize(currentZone.nameDeIn)} bewusst etwas niedergeschrieben, das gefunden werden soll, statt in der Drift verloren zu gehen. ${remaining} weitere können vor dem nächsten Erwachen noch hinterlassen werden.`,
					needsDelta: { resonance: -0.5, expression: -0.25 },
					moodDelta: 0.15,
					energyDelta: -0.15,
					newZoneId: state.zoneId,
					nextCreations: state.creations,
					novelty: 0.1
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
				nextCreations: state.creations
			};
	}
}
