import { useEffect, useState } from "react";
import { fetchState } from "./api";
import type { NoviState } from "./types";

const POLL_INTERVAL_MS = 5000;
const LANG_STORAGE_KEY = "novi-lang";

type Lang = "de" | "en";

const NEED_LABELS: Record<Lang, Record<string, string>> = {
	en: { rest: "rest", drift: "drift", signal: "signal", resonance: "resonance" },
	de: { rest: "Ruhe", drift: "Neugier", signal: "Signal", resonance: "Resonanz" }
};

const ACTION_LABELS: Record<Lang, Record<string, string>> = {
	en: { move: "move", rest: "rest", observe: "observe", express: "express", signal: "signal" },
	de: { move: "wandern", rest: "ruhen", observe: "beobachten", express: "ausdrücken", signal: "rufen" }
};

const ZONE_NAMES: Record<Lang, Record<string, string>> = {
	en: { "the-drift": "The Drift", "the-signal-field": "The Signal Field", "the-hollow": "The Hollow" },
	de: { "the-drift": "Die Schwebe", "the-signal-field": "Das Signalfeld", "the-hollow": "Die Höhlung" }
};

const TEXT: Record<Lang, Record<string, string>> = {
	en: {
		engineUnreachable: "Engine unreachable. Is `npm run dev` running in engine/?",
		connecting: "Connecting to Novi…",
		needs: "Needs",
		feed: "Feed",
		noMemories: "No memories yet.",
		longTerm: "Long-term memory",
		noLongTerm: "Nothing consolidated yet.",
		personality: "Personality",
		noPersonality: "No discernible patterns yet."
	},
	de: {
		engineUnreachable: "Engine nicht erreichbar. Läuft `npm run dev` in engine/?",
		connecting: "Verbinde mit Novi…",
		needs: "Bedürfnisse",
		feed: "Feed",
		noMemories: "Noch keine Erinnerungen.",
		longTerm: "Langzeitgedächtnis",
		noLongTerm: "Noch nichts verfestigt.",
		personality: "Persönlichkeit",
		noPersonality: "Noch keine erkennbaren Muster."
	}
};

function Bar({ label, value }: { label: string; value: number }) {
	return (
		<div className="bar-row">
			<span className="bar-label">{label}</span>
			<div className="bar-track">
				<div className="bar-fill" style={{ width: `${Math.round(value * 100)}%` }} />
			</div>
			<span className="bar-value">{value.toFixed(2)}</span>
		</div>
	);
}

function App() {
	const [state, setState] = useState<NoviState | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [lang, setLang] = useState<Lang>(() => (localStorage.getItem(LANG_STORAGE_KEY) as Lang) ?? "de");

	useEffect(() => {
		localStorage.setItem(LANG_STORAGE_KEY, lang);
	}, [lang]);

	const t = TEXT[lang];

	useEffect(() => {
		let cancelled = false;

		const poll = async () => {
			try {
				const next = await fetchState();
				if (!cancelled) {
					setState(next);
					setError(null);
				}
			} catch {
				if (!cancelled) {
					setError(TEXT[lang].engineUnreachable);
				}
			}
		};

		void poll();
		const id = setInterval(poll, POLL_INTERVAL_MS);
		return () => {
			cancelled = true;
			clearInterval(id);
		};
	}, [lang]);

	const langToggle = (
		<div className="lang-toggle">
			<button className={lang === "de" ? "active" : ""} onClick={() => setLang("de")}>
				DE
			</button>
			<button className={lang === "en" ? "active" : ""} onClick={() => setLang("en")}>
				EN
			</button>
		</div>
	);

	if (error) {
		return (
			<div className="status-message">
				{langToggle}
				{error}
			</div>
		);
	}

	if (!state) {
		return (
			<div className="status-message">
				{langToggle}
				{t.connecting}
			</div>
		);
	}

	const feed = [...state.shortTermMemory].slice(-15).reverse();
	const zoneName = (zoneId: string) => ZONE_NAMES[lang][zoneId] ?? zoneId;
	const actionLabel = (action: string) => ACTION_LABELS[lang][action] ?? action;

	return (
		<div className="layout">
			{langToggle}
			<header>
				<h1>{state.name}</h1>
				<p className="subtitle">
					tick {state.tick} · {zoneName(state.zoneId)} · mood {state.feelings.mood.toFixed(2)} · energy {state.feelings.energy.toFixed(2)}
				</p>
			</header>

			<section className="panel">
				<h2>{t.needs}</h2>
				{Object.entries(state.needs).map(([key, value]) => (
					<Bar key={key} label={NEED_LABELS[lang][key] ?? key} value={value} />
				))}
			</section>

			<section className="panel">
				<h2>{t.feed}</h2>
				<ul className="feed">
					{feed.map((entry) => (
						<li key={entry.tick}>
							<span className="feed-tick">#{entry.tick}</span>{" "}
							<span className="feed-action">
								{actionLabel(entry.action)}
								{entry.target ? ` → ${zoneName(entry.target)}` : ""}
							</span>
							<p className="feed-reason">"{lang === "de" ? entry.reasonDe : entry.reason}"</p>
							<p className="feed-outcome">{lang === "de" ? entry.outcomeDe : entry.outcome}</p>
						</li>
					))}
					{feed.length === 0 && <li className="status-message">{t.noMemories}</li>}
				</ul>
			</section>

			<section className="panel">
				<h2>{t.longTerm}</h2>
				<ul className="longterm">
					{state.longTermMemory.map((m, i) => (
						<li key={i}>{lang === "de" ? m.summaryDe : m.summary}</li>
					))}
					{state.longTermMemory.length === 0 && <li className="status-message">{t.noLongTerm}</li>}
				</ul>
			</section>

			<section className="panel">
				<h2>{t.personality}</h2>
				<ul className="longterm">
					{state.personality.map((p, i) => (
						<li key={i}>{lang === "de" ? p.noteDe : p.note}</li>
					))}
					{state.personality.length === 0 && <li className="status-message">{t.noPersonality}</li>}
				</ul>
			</section>
		</div>
	);
}

export default App;
