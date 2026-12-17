import { ACTIONS, ZONES } from "../world/definition.js";

// The model only sees English terms in its payload and otherwise carries them over into its German
// ("der Drang zu expressen"), so it gets fixed German words for everything in its world.
const NEED_NAMES_DE = {
	rest: "Ruhebedürfnis",
	drift: "Bewegungsdrang",
	expression: "Ausdrucksbedürfnis / Drang, mich auszudrücken",
	resonance: "Bedürfnis nach Resonanz"
};

const glossary = [
	...ACTIONS.map((a) => `${a.label} = ${a.labelDe}`),
	...Object.entries(NEED_NAMES_DE).map(([en, de]) => `${en} (need) = ${de}`),
	...ZONES.map((z) => `${z.name} = ${z.nameDe}`),
	"tick = Tick (plural Ticks, never \"Zecke\")",
	"cycle = Zyklus",
	"creation = Gebilde",
	"message slots = Plätze für Botschaften",
	"boredom = Langeweile"
].join("; ");

// The model now and then slips a Cyrillic letter that looks just like a Latin one into a word ("umformе").
const LOOKALIKES: Record<string, string> = {
	"\u0430": "a", "\u0435": "e", "\u043e": "o", "\u0440": "p", "\u0441": "c", "\u0443": "y", "\u0445": "x", "\u0456": "i",
	"\u0410": "A", "\u0412": "B", "\u0415": "E", "\u041a": "K", "\u041c": "M", "\u041d": "H", "\u041e": "O", "\u0420": "P",
	"\u0421": "C", "\u0422": "T", "\u0425": "X", "\u0406": "I"
};

export function toLatin(text: string): string {
	return text.replace(/[\u0400-\u04ff]/g, (letter) => LOOKALIKES[letter] ?? letter);
}

export const GERMAN_STYLE = `Every German text must be entirely German: natural, correct sentences without English words or half-translated ones (never "expressen", but "mich ausdrücken"). Use these terms, inflected and phrased as the sentence needs: ${glossary}. For a creation, use its German name.`;
