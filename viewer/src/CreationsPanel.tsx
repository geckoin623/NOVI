import type { Creation, CreationEventType, CreationLogEntry } from "./types";

type Lang = "de" | "en";

const TEXT = {
	en: {
		creations: "Creations",
		none: "Nothing created yet.",
		reshaped: "reshaped",
		story: "Life story",
		archive: "Dissolved",
		events: { created: "came into being", shaped: "reshaped", met: "came upon again", dissolved: "dissolved" } as Record<CreationEventType, string>
	},
	de: {
		creations: "Gebilde",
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
	creations,
	log,
	lang,
	zoneName,
	timeLabel
}: {
	creations: Creation[];
	log: CreationLogEntry[];
	lang: Lang;
	zoneName: (zoneId: string) => string;
	timeLabel: (tick: number) => string;
}) {
	const t = TEXT[lang];
	const storyOf = (id: string) => log.filter((e) => e.creationId === id);
	const alive = [...creations].sort((a, b) => b.lastShapedAtTick - a.lastShapedAtTick);
	const dissolved = log.filter((e) => e.type === "dissolved").reverse();

	return (
		<section className="panel">
			<h2>{t.creations}</h2>
			<ul className="longterm">
				{alive.map((c) => (
					<li key={c.id} className="creation-entry">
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
		</section>
	);
}
