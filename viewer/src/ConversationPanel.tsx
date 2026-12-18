import { useState } from "react";
import { Pager } from "./Pager";
import type { Exchange, SignKind } from "./types";

type Lang = "de" | "en";

const PAGE_SIZE = 5;

const SIGN_KINDS: SignKind[] = ["touch", "echo", "light", "crack"];

// What each sign is to N-0 when it comes upon it, shown as a hint.
const SIGNS: Record<Lang, Record<SignKind, { label: string; hint: string }>> = {
	en: {
		touch: { label: "Touch", hint: "Something has brushed against the trace and left it where it was." },
		echo: { label: "Echo", hint: "Part of its own pattern comes back, slightly changed." },
		light: { label: "Light", hint: "A small, warm light glows beside the trace." },
		crack: { label: "Crack", hint: "A fine line runs straight across the trace." }
	},
	de: {
		touch: { label: "Berührung", hint: "Etwas hat die Spur gestreift und liegen lassen." },
		echo: { label: "Echo", hint: "Ein Teil ihres eigenen Musters kehrt zurück, leicht verändert." },
		light: { label: "Licht", hint: "Neben der Spur glimmt ein kleines, warmes Licht." },
		crack: { label: "Riss", hint: "Eine feine Linie läuft quer durch die Spur." }
	}
};

const TEXT = {
	en: {
		none: "No messages yet.",
		you: "You",
		answer: "Answer with a sign:",
		notFound: "N-0 hasn't found it yet",
		foundAfter: (ticks: number) => `N-0 found it ${ticks} ${ticks === 1 ? "tick" : "ticks"} later and thought:`,
		found: "N-0 found it and thought:",
		foundNoThought: "N-0 has just found it",
		metAgain: (times: number) => (times === 1 ? "N-0 came upon it once more" : `N-0 came upon it ${times} more times`),
		took: "Message taken",
		noticedAfter: (ticks: number) => `N-0 noticed it ${ticks} ${ticks === 1 ? "tick" : "ticks"} later and thought:`,
		noticedAfterSleep: "N-0 noticed it on waking and thought:",
		failed: "Couldn't be left behind:",
		take: "Take the message away",
		newer: "Newer",
		older: "Older",
		page: "Page"
	},
	de: {
		none: "Noch keine Botschaften.",
		you: "Du",
		answer: "Mit einem Zeichen antworten:",
		notFound: "N-0 hat es noch nicht gefunden",
		foundAfter: (ticks: number) => `N-0 fand es ${ticks} ${ticks === 1 ? "Tick" : "Ticks"} später und dachte:`,
		found: "N-0 fand es und dachte:",
		foundNoThought: "N-0 hat es gerade gefunden",
		metAgain: (times: number) => `N-0 ist noch ${times}-mal darauf gestoßen`,
		took: "Botschaft mitgenommen",
		noticedAfter: (ticks: number) => `N-0 bemerkte es ${ticks} ${ticks === 1 ? "Tick" : "Ticks"} später und dachte:`,
		noticedAfterSleep: "N-0 bemerkte es nach dem Aufwachen und dachte:",
		failed: "Konnte nicht hinterlassen werden:",
		take: "Botschaft mitnehmen",
		newer: "Neuere",
		older: "Ältere",
		page: "Seite"
	}
};

export function ConversationPanel({
	exchanges,
	lang,
	timeLabel,
	canSign,
	busy,
	onSign,
	onTake
}: {
	exchanges: Exchange[];
	lang: Lang;
	timeLabel: (tick: number) => string;
	canSign: boolean;
	busy: boolean;
	onSign: (id: string, kind: SignKind) => void;
	onTake: (id: string) => void;
}) {
	const t = TEXT[lang];
	const [page, setPage] = useState(1);
	const pageCount = Math.max(1, Math.ceil(exchanges.length / PAGE_SIZE));
	const current = Math.min(page, pageCount);
	const shown = [...exchanges].reverse().slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

	const noticedLine = ({ takenAtTick, noticed }: Exchange) => {
		if (!noticed || takenAtTick === null) return null;
		const ticks = noticed.tick - takenAtTick;
		return ticks > 1 ? t.noticedAfterSleep : t.noticedAfter(ticks);
	};

	const foundLine = ({ sign, reaction }: Exchange) => {
		if (!sign) return null;
		if (sign.foundAtTick === null) return t.notFound;
		if (!reaction) return t.foundNoThought;
		return sign.leftAtTick === null ? t.found : t.foundAfter(sign.foundAtTick - sign.leftAtTick);
	};

	return (
		<>
			<ol className="exchanges">
				{shown.map((x) => (
					<li key={x.id} className="exchange">
						<div className={x.failed ? "bubble bubble-failed" : "bubble"}>
							<div className="bubble-head">
								<b>N-0</b> {timeLabel(x.tick)}
								{x.isThere && (
									<button className="delete-message" onClick={() => onTake(x.id)} disabled={busy} aria-label={t.take} title={t.take}>
										<svg viewBox="0 0 24 24" aria-hidden="true">
											<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
										</svg>
									</button>
								)}
							</div>
							<p>{lang === "de" ? x.textDe : x.text}</p>
						</div>
						{x.failed && (
							<p className="exchange-note">
								{t.failed} {lang === "de" ? x.failed.outcomeDe : x.failed.outcome}
							</p>
						)}

						{x.sign && (
							<>
								<div className="bubble bubble-you">
									<div className="bubble-head">
										<b>{t.you}</b> {x.sign.leftAtTick !== null && timeLabel(x.sign.leftAtTick)}
									</div>
									<p>
										<strong>{SIGNS[lang][x.sign.kind].label}</strong> {SIGNS[lang][x.sign.kind].hint}
									</p>
								</div>
								<p className="exchange-note">{foundLine(x)}</p>
							</>
						)}
						{x.reaction && (
							<div className="bubble">
								<p className="bubble-thought">"{lang === "de" ? x.reaction.textDe : x.reaction.text}"</p>
							</div>
						)}
						{x.metAgainAtTicks.length > 0 && <p className="exchange-note">{t.metAgain(x.metAgainAtTicks.length)}</p>}

						{!x.isThere && !x.failed && (
							<div className="bubble bubble-you">
								<div className="bubble-head">
									<b>{t.you}</b> {x.takenAtTick !== null && timeLabel(x.takenAtTick)}
								</div>
								<p>{t.took}</p>
							</div>
						)}
						{x.noticed && (
							<>
								<p className="exchange-note">{noticedLine(x)}</p>
								<div className="bubble">
									<p className="bubble-thought">"{lang === "de" ? x.noticed.textDe : x.noticed.text}"</p>
								</div>
							</>
						)}

						{x.isThere && !x.sign && canSign && (
							<div className="exchange-answer">
								<span>{t.answer}</span>
								<div className="sign-buttons">
									{SIGN_KINDS.map((kind) => (
										<button key={kind} title={SIGNS[lang][kind].hint} onClick={() => onSign(x.id, kind)} disabled={busy}>
											{SIGNS[lang][kind].label}
										</button>
									))}
								</div>
							</div>
						)}
					</li>
				))}
			</ol>
			{exchanges.length === 0 && <p className="status-message">{t.none}</p>}
			<Pager page={current} pageCount={pageCount} onChange={setPage} labels={{ newer: t.newer, older: t.older, page: t.page }} />
		</>
	);
}
