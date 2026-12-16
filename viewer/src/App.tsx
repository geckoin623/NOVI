import { useEffect, useState } from "react";
import { fetchState } from "./api";
import type { NoviState } from "./types";

const POLL_INTERVAL_MS = 5000;

const NEED_LABELS: Record<string, string> = {
	rest: "rest",
	drift: "drift",
	signal: "signal",
	resonance: "resonance"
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
					setError("Engine nicht erreichbar. Läuft `npm run dev` in engine/?");
				}
			}
		};

		void poll();
		const id = setInterval(poll, POLL_INTERVAL_MS);
		return () => {
			cancelled = true;
			clearInterval(id);
		};
	}, []);

	if (error) {
		return <div className="status-message">{error}</div>;
	}

	if (!state) {
		return <div className="status-message">Verbinde mit Novi…</div>;
	}

	const feed = [...state.shortTermMemory].slice(-15).reverse();

	return (
		<div className="layout">
			<header>
				<h1>{state.name}</h1>
				<p className="subtitle">
					tick {state.tick} · zone <strong>{state.zoneId}</strong> · mood {state.feelings.mood.toFixed(2)} · energy {state.feelings.energy.toFixed(2)}
				</p>
			</header>

			<section className="panel">
				<h2>Needs</h2>
				{Object.entries(state.needs).map(([key, value]) => (
					<Bar key={key} label={NEED_LABELS[key] ?? key} value={value} />
				))}
			</section>

			<section className="panel">
				<h2>Feed</h2>
				<ul className="feed">
					{feed.map((entry) => (
						<li key={entry.tick}>
							<span className="feed-tick">#{entry.tick}</span>{" "}
							<span className="feed-action">
								{entry.action}
								{entry.target ? ` → ${entry.target}` : ""}
							</span>
							<p className="feed-reason">"{entry.reason}"</p>
							<p className="feed-outcome">{entry.outcome}</p>
						</li>
					))}
					{feed.length === 0 && <li className="status-message">Noch keine Erinnerungen.</li>}
				</ul>
			</section>

			<section className="panel">
				<h2>Long-term memory</h2>
				<ul className="longterm">
					{state.longTermMemory.map((m, i) => (
						<li key={i}>{m.summary}</li>
					))}
					{state.longTermMemory.length === 0 && <li className="status-message">Noch nichts verfestigt.</li>}
				</ul>
			</section>

			<section className="panel">
				<h2>Personality</h2>
				<ul className="longterm">
					{state.personality.map((p, i) => (
						<li key={i}>{p.note}</li>
					))}
					{state.personality.length === 0 && <li className="status-message">Noch keine erkennbaren Muster.</li>}
				</ul>
			</section>
		</div>
	);
}

export default App;
