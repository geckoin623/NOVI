import { useEffect, useRef } from "react";
import type { Creation, CreationEventType, CreationLogEntry } from "./types";

type Lang = "de" | "en";

const TEXT = {
	en: {
		none: "Nothing created yet.",
		reshaped: "reshaped",
		story: "Life story",
		archive: "Dissolved",
		events: { created: "came into being", shaped: "reshaped", met: "came upon again", dissolved: "dissolved" } as Record<CreationEventType, string>
	},
	de: {
		none: "Derzeit keine Gebilde.",
		reshaped: "umgeformt",
		story: "Lebensgeschichte",
		archive: "Aufgelöst",
		events: { created: "entstanden", shaped: "umgeformt", met: "wiedergefunden", dissolved: "aufgelöst" } as Record<CreationEventType, string>
	}
};

function Story({ entries, lang, timeLabel }: { entries: CreationLogEntry[]; lang: Lang; timeLabel: (tick: number) => string }) {
	const t = TEXT[lang];
	if (entries.length === 0) return null;
	return (
		<details className="creation-story">
			<summary>
				{t.story} ({entries.length})
			</summary>
			<ol>
				{entries.map((e) => (
					<li key={e.tick}>
						<p className="creation-event">
							{timeLabel(e.tick)} · {t.events[e.type]}
						</p>
						{/* Only these two moments gave it a new form; otherwise it would just repeat the one before. */}
						{(e.type === "created" || e.type === "shaped") && (
							<p>
								<span className="creation-name">{lang === "de" ? e.nameDe : e.name}</span>: {lang === "de" ? e.formDe : e.form}
							</p>
						)}
						<p className="creation-thought">"{lang === "de" ? e.reasonDe : e.reason}"</p>
					</li>
				))}
			</ol>
		</details>
	);
}

export function CreationsPanel({
	selected,
	creations,
	log,
	lang,
	zoneName,
	timeLabel
}: {
	selected: { id: string } | null;
	creations: Creation[];
	log: CreationLogEntry[];
	lang: Lang;
	zoneName: (zoneId: string) => string;
	timeLabel: (tick: number) => string;
}) {
	const t = TEXT[lang];
	const selectedEntry = useRef<HTMLLIElement>(null);

	// Only when one is picked in the world, not on every update, so reading on is never interrupted.
	useEffect(() => {
		const entry = selectedEntry.current;
		if (!selected || !entry) return;
		const story = entry.querySelector("details");
		if (story) story.open = true;
		entry.scrollIntoView({ block: "start" });
	}, [selected]);

	const storyOf = (id: string) => log.filter((e) => e.creationId === id);
	const alive = [...creations].sort((a, b) => b.lastShapedAtTick - a.lastShapedAtTick);
	const dissolved = log.filter((e) => e.type === "dissolved").reverse();

	return (
		<>
			<ul className="longterm">
				{alive.map((c) => (
					<li
						key={c.id}
						ref={c.id === selected?.id ? selectedEntry : undefined}
						className={c.id === selected?.id ? "creation-entry creation-entry-selected" : "creation-entry"}
					>
						<p className="creation-name">{lang === "de" ? c.nameDe : c.name}</p>
						<p>{lang === "de" ? c.formDe : c.form}</p>
						<p className="feed-stats">
							{zoneName(c.zoneId)} · {timeLabel(c.createdAtTick)}
							{c.timesShaped > 0 ? ` · ${c.timesShaped}× ${t.reshaped}` : ""}
						</p>
						<Story entries={storyOf(c.id)} lang={lang} timeLabel={timeLabel} />
					</li>
				))}
				{alive.length === 0 && <li className="status-message">{t.none}</li>}
			</ul>
			{dissolved.length > 0 && (
				<details className="creation-archive">
					<summary>
						{t.archive} ({dissolved.length})
					</summary>
					<ul className="longterm">
						{dissolved.map((e) => (
							<li key={e.creationId} className="creation-entry">
								<p className="creation-name">{lang === "de" ? e.nameDe : e.name}</p>
								<p>{lang === "de" ? e.formDe : e.form}</p>
								<p className="feed-stats">
									{zoneName(e.zoneId)} · {t.events.dissolved}: {timeLabel(e.tick)}
								</p>
								<Story entries={storyOf(e.creationId)} lang={lang} timeLabel={timeLabel} />
							</li>
						))}
					</ul>
				</details>
			)}
		</>
	);
}
