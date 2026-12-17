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

export const GERMAN_STYLE = `Every German text must be entirely German: natural, correct sentences without English words or half-translated ones (never "expressen", but "mich ausdrücken"). Use these terms, inflected and phrased as the sentence needs: ${glossary}. For a creation, use its German name.`;
