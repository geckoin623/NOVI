import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { Creation, FadedCreation, NoviState } from "../types.js";
import { getZone } from "./definition.js";
import { GERMAN_STYLE, toLatin } from "../mind/language.js";
import { MODEL, toPromptJson } from "../mind/model.js";

// The world lives on its own: once a cycle, while N-0 sleeps, whatever N-0 left untouched changes by itself
// and loses some of its hold. Only making or reshaping it renews that. Nothing here is told to N-0;
// it finds out by coming upon what became of its creations.

// How much of its hold a creation loses in a cycle nobody reshaped it: gone after four such cycles.
const FADE_PER_CYCLE = 0.25;
const MAX_FORM_LENGTH = 300;

// How a creation appears to N-0, without a number it could count down.
export function vitalityWord(vitality: number): "vivid" | "fading" | "faint" {
	if (vitality > 0.6) return "vivid";
	if (vitality > 0.3) return "fading";
	return "faint";
}

export interface WorldChange {
	creations: Creation[];
	changed: Creation[];
	faded: FadedCreation[];
}

const SYSTEM_PROMPT = `You are the world of Novi, a small, non-human, abstract space of drifting zones. You are not N-0, the entity living here, and you have no thoughts or wishes of your own.
N-0 made the creations you are given and has left them untouched for a while. Left alone, things here do not stay as they were: say how each one has changed on its own.
A change can be anything the place would do to it: drifting, weathering, taking on something of its zone, growing in a direction nobody chose, losing a part, settling. It follows from what the creation was and where it is. Never explain it, and never make it about N-0 or about anyone's feelings.
"state" is how much hold it still has: "vivid" ones change but keep their strength, "fading" ones grow thinner or quieter, "faint" ones are close to being gone.
Describe each as it is now, 1-2 short sentences, under 250 characters, in English ("form") and as a natural German rendering ("formDe").
${GERMAN_STYLE}
Respond only by calling the change tool.`;

const CHANGE_TOOL = {
	name: "change",
	description: "Record what each untouched creation has become.",
	input_schema: {
		type: "object" as const,
		properties: {
			changes: {
				type: "array",
				items: {
					type: "object",
					properties: {
						id: { type: "string" },
						form: { type: "string", description: "What it is like now, in English. Under 250 characters." },
						formDe: { type: "string", description: "The same, naturally rendered in German. Under 250 characters." }
					},
					required: ["id", "form", "formDe"]
				}
			}
		},
		required: ["changes"]
	}
};

const clipped = z.string().min(1).transform((s) => {
	const t = toLatin(s.trim());
	return t.length > MAX_FORM_LENGTH ? `${t.slice(0, MAX_FORM_LENGTH - 1).trimEnd()}…` : t;
});
const ChangeSchema = z.object({ changes: z.array(z.object({ id: z.string(), form: clipped, formDe: clipped })).default([]) });

async function describeChanges(client: Anthropic, untended: Creation[]): Promise<Map<string, { form: string; formDe: string }>> {
	const payload = untended.map((c) => {
		const zone = getZone(c.zoneId);
		return { id: c.id, name: c.name, form: c.form, zone: zone ? `${zone.name}: ${zone.description}` : c.zoneId, state: vitalityWord(c.vitality) };
	});
	const response = await client.messages.create({
		model: MODEL,
		max_tokens: 4096,
		system: SYSTEM_PROMPT,
		tools: [CHANGE_TOOL],
		tool_choice: { type: "tool", name: "change" },
		messages: [{ role: "user", content: `Untouched creations:\n${toPromptJson(payload)}` }]
	});
	console.log(`[novi] world change usage: input=${response.usage.input_tokens} output=${response.usage.output_tokens}`);
	const toolUse = response.content.find((b) => b.type === "tool_use");
	const parsed = toolUse && toolUse.type === "tool_use" ? ChangeSchema.safeParse(toolUse.input) : null;
	if (!parsed?.success) {
		console.error("[novi] world change: no usable answer, the forms stay as they were this cycle.");
		return new Map();
	}
	return new Map(parsed.data.changes.map((c) => [c.id, { form: c.form, formDe: c.formDe }]));
}

// Runs once per cycle at falling asleep. "since" is when N-0 last fell asleep: what it made or reshaped after that was tended.
export async function liveOn(client: Anthropic, state: NoviState, since: number): Promise<WorldChange> {
	const tended = (c: Creation) => c.lastShapedAtTick > since;
	const aged = state.creations.map((c) => (tended(c) ? { ...c, vitality: 1 } : { ...c, vitality: Math.max(0, c.vitality - FADE_PER_CYCLE) }));

	const faded: FadedCreation[] = aged
		.filter((c) => c.vitality <= 0)
		.map((c) => ({ id: c.id, zoneId: c.zoneId, name: c.name, nameDe: c.nameDe, fadedAtTick: state.tick }));
	const remaining = aged.filter((c) => c.vitality > 0);

	const untended = remaining.filter((c) => !tended(c));
	let forms = new Map<string, { form: string; formDe: string }>();
	if (untended.length > 0) {
		try {
			forms = await describeChanges(client, untended);
		} catch (err) {
			// The world still ages its creations; only their new look is missing this cycle.
			console.error("[novi] world change failed:", err);
		}
	}

	const changed: Creation[] = [];
	const creations = remaining.map((c) => {
		const form = forms.get(c.id);
		if (!form || tended(c)) return c;
		const next = { ...c, ...form, changedSinceMet: true };
		changed.push(next);
		return next;
	});
	return { creations, changed, faded };
}
