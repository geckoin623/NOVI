import { useEffect, useRef, useState } from "react";
import { deleteMessage, fetchCreationLog, fetchOlderFeed, fetchState, fetchTickInterval, leaveSign, setTickInterval, wakeUp } from "./api";
import type { CreationLogEntry, LongTermMemory, MemoryEntry, NoviState, PersonalityTraitKey, SignKind } from "./types";
import { TICKS_PER_CYCLE, toNoviTime } from "./time";
import { CreationsPanel } from "./CreationsPanel";
import { boredomGauge, energyGauge, moodGauge, needGauge } from "./gauges";
import { InfoBar } from "./InfoBar";
import { SidebarSection } from "./SidebarSection";
import { WorldView } from "./WorldView";

const POLL_INTERVAL_MS = 5000;
const LANG_STORAGE_KEY = "novi-lang";
const FEED_PAGE_SIZE = 15;

type Lang = "de" | "en";

type SectionId = "creations" | "messages" | "feed" | "longTerm" | "personality";

const NEED_LABELS: Record<Lang, Record<string, string>> = {
	en: { rest: "rest", drift: "drift", expression: "expression", resonance: "resonance" },
	de: { rest: "Ruhe", drift: "Bewegung", expression: "Ausdruck", resonance: "Resonanz" }
};

const TRAIT_LABELS: Record<Lang, Record<PersonalityTraitKey, string>> = {
	en: { curiosity: "curiosity", calm: "calm", expressiveness: "expressiveness", sociability: "sociability" },
	de: { curiosity: "Neugier", calm: "Gelassenheit", expressiveness: "Ausdruckskraft", sociability: "Geselligkeit" }
};

const ACTION_LABELS: Record<Lang, Record<string, string>> = {
	en: { move: "move", rest: "rest", observe: "observe", express: "express", shape: "reshape", dissolve: "dissolve", signal: "signal", message: "message", "message-received": "message received" },
	de: { move: "wandern", rest: "ruhen", observe: "beobachten", express: "ausdrücken", shape: "umformen", dissolve: "auflösen", signal: "rufen", message: "Botschaft hinterlassen", "message-received": "Botschaft abgeholt" }
};

const ZONE_NAMES: Record<Lang, Record<string, string>> = {
	en: { "the-drift": "The Drift", "the-signal-field": "The Signal Field", "the-hollow": "The Hollow" },
	de: { "the-drift": "Die Drift", "the-signal-field": "Das Signalfeld", "the-hollow": "Die Höhle" }
};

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

const SIGN_KINDS: SignKind[] = ["touch", "echo", "light", "crack"];

const TEXT: Record<Lang, Record<string, string>> = {
	en: {
		engineUnreachable: "Engine unreachable. Is `npm run dev` running in engine/?",
		connecting: "Connecting to Novi…",
		mood: "mood",
		energy: "energy",
		boredom: "boredom",
		feelings: "Feelings",
		needs: "Needs",
		settings: "Settings",
		language: "Language",
		creations: "Creations",
		speed: "Tick speed",
		wakesIn: "wakes in",
		wakeUp: "Wake up",
		feed: "Feed",
		noMemories: "No memories yet.",
		longTerm: "Long-term memory",
		cycle: "Cycle",
		tick: "Tick",
		ticks: "ticks",
		noLongTerm: "Nothing consolidated yet.",
		newerGroup: "Newer",
		olderGroup: "Older",
		personality: "Personality",
		noPersonality: "No discernible patterns yet.",
		messages: "Messages",
		noMessages: "No messages yet.",
		deleteMessage: "Delete",
		signNotFound: "not found yet",
		signFound: "found",
		showReaction: "Show N-0's reaction in the feed",
		nextSign: "Next sign possible from cycle",
		prevPage: "Newer",
		nextPage: "Older",
		pageOf: "Page",
		loadingPage: "Loading…",
		allActions: "All actions"
	},
	de: {
		engineUnreachable: "Engine nicht erreichbar. Läuft `npm run dev` in engine/?",
		connecting: "Verbinde mit Novi…",
		mood: "Stimmung",
		energy: "Energie",
		boredom: "Langeweile",
		feelings: "Gefühle",
		needs: "Bedürfnisse",
		settings: "Einstellungen",
		language: "Sprache",
		creations: "Gebilde",
		speed: "Tick-Tempo",
		wakesIn: "erwacht in",
		wakeUp: "Aufwecken",
		feed: "Feed",
		noMemories: "Noch keine Erinnerungen.",
		longTerm: "Langzeitgedächtnis",
		cycle: "Zyklus",
		tick: "Tick",
		ticks: "Ticks",
		noLongTerm: "Noch nichts verfestigt.",
		newerGroup: "Neuere",
		olderGroup: "Ältere",
		personality: "Persönlichkeit",
		noPersonality: "Noch keine erkennbaren Muster.",
		messages: "Botschaften",
		noMessages: "Noch keine Botschaften.",
		deleteMessage: "Löschen",
		signNotFound: "noch nicht gefunden",
		signFound: "gefunden",
		showReaction: "N-0s Reaktion im Feed zeigen",
		nextSign: "Nächstes Zeichen möglich ab Zyklus",
		prevPage: "Neuere",
		nextPage: "Ältere",
		pageOf: "Seite",
		loadingPage: "Lädt…",
		allActions: "Alle Aktionen"
	}
};

interface LongTermGroup {
	sleptAtTick: number;
	entries: LongTermMemory[];
}

// Groups by sleep, since all
// memories promoted during the same sleep share that sleep's tick as createdAtTick. Newest cycle first.
function groupLongTermBySleep(entries: LongTermMemory[]): LongTermGroup[] {
	const bySleep = new Map<number, LongTermGroup>();
	for (const entry of entries) {
		const key = entry.createdAtTick;
		const existing = bySleep.get(key);
		if (existing) {
			existing.entries.push(entry);
		} else {
			bySleep.set(key, { sleptAtTick: key, entries: [entry] });
		}
	}
	const groups = [...bySleep.values()];
	groups.sort((a, b) => b.sleptAtTick - a.sleptAtTick);
	return groups;
}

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
	const [tickSeconds, setTickSeconds] = useState<number | null>(null);
	const [archivedPages, setArchivedPages] = useState<MemoryEntry[][]>([]);
	const [pageIndex, setPageIndex] = useState(0);
	const [hasMoreOlder, setHasMoreOlder] = useState(true);
	const [loadingPage, setLoadingPage] = useState(false);
	const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null);
	const [signingMessageId, setSigningMessageId] = useState<string | null>(null);
	const [actionFilter, setActionFilter] = useState<string>("");
	const [wakingUp, setWakingUp] = useState(false);
	const [openSection, setOpenSection] = useState<SectionId | null>(null);
	// A fresh object per click, so clicking the same creation again brings it back into view.
	const [selectedCreation, setSelectedCreation] = useState<{ id: string } | null>(null);
	// The moment N-0 found a sign, and its next one: the first thought that can know of it.
	const [reaction, setReaction] = useState<{ foundAt: number; target: number } | null>(null);
	const reactionRef = useRef<HTMLLIElement>(null);
	const [longTermIndex, setLongTermIndex] = useState(0);
	const [creationLog, setCreationLog] = useState<CreationLogEntry[]>([]);

	useEffect(() => {
		localStorage.setItem(LANG_STORAGE_KEY, lang);
	}, [lang]);

	// Asked again on every (re)connect and tick: the engine may have been unreachable at first, and a
	// restart resets its speed. Never while the slider is being moved, so it can't jump away.
	const adjustingSpeed = useRef(false);
	const connected = state !== null && error === null;
	const currentTick = state?.tick;
	useEffect(() => {
		if (!connected) return;
		let cancelled = false;
		fetchTickInterval()
			.then((seconds) => {
				if (!cancelled && !adjustingSpeed.current) setTickSeconds(seconds);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [connected, currentTick]);

	const handleSpeedCommit = async (seconds: number) => {
		setTickSeconds(seconds);
		try {
			const confirmed = await setTickInterval(seconds);
			setTickSeconds(confirmed);
		} catch {
			// engine unreachable; local polling will surface the error state
		} finally {
			adjustingSpeed.current = false;
		}
	};

	const handleWakeUp = async () => {
		setWakingUp(true);
		try {
			await wakeUp();
			setState((prev) => (prev ? { ...prev, isAsleep: false, sleepUntilTick: null } : prev));
		} catch {
			// engine unreachable; sleeping banner stays, user can retry
		} finally {
			setWakingUp(false);
		}
	};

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

	useEffect(() => {
		if (reaction) reactionRef.current?.scrollIntoView({ block: "center" });
	}, [reaction]);

	// Life stories can only grow when a tick has passed.
	useEffect(() => {
		if (currentTick === undefined) return;
		let cancelled = false;
		fetchCreationLog()
			.then((log) => {
				if (!cancelled) setCreationLog(log);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [currentTick]);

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
				<p>{error}</p>
			</div>
		);
	}

	if (!state) {
		return (
			<div className="status-message">
				{langToggle}
				<p>{t.connecting}</p>
			</div>
		);
	}

	const longTermGroups = groupLongTermBySleep(state.longTermMemory);
	const clampedGroupIndex = Math.min(longTermIndex, Math.max(0, longTermGroups.length - 1));
	const currentLongTermGroup = longTermGroups[clampedGroupIndex];

	const filteredLive = actionFilter ? state.shortTermMemory.filter((e) => e.action === actionFilter) : state.shortTermMemory;
	const livePage = [...filteredLive].slice(-FEED_PAGE_SIZE).reverse();
	const currentFeedPage = pageIndex === 0 ? livePage : (archivedPages[pageIndex - 1] ?? []);
	const zoneName = (zoneId: string) => ZONE_NAMES[lang][zoneId] ?? zoneId;
	const actionLabel = (action: string) => ACTION_LABELS[lang][action] ?? action;

	const noviTimeLabel = (absoluteTick: number) => {
		const { cycle, tick } = toNoviTime(absoluteTick);
		return `${t.cycle} ${cycle} · ${t.tick} ${tick}`;
	};
	const sleepRemainingTicks = Math.max(0, (state.sleepUntilTick ?? state.tick) - state.tick);

	const isOnLastFetchedPage = pageIndex === 0 ? archivedPages.length === 0 : pageIndex - 1 === archivedPages.length - 1;
	const canGoOlder = currentFeedPage.length > 0 && !(isOnLastFetchedPage && !hasMoreOlder);

	const handlePrevPage = () => {
		setPageIndex((i) => Math.max(0, i - 1));
	};

	const handleNextPage = async () => {
		const nextIndex = pageIndex + 1;
		if (nextIndex - 1 < archivedPages.length) {
			setPageIndex(nextIndex);
			return;
		}
		const oldestShown = currentFeedPage[currentFeedPage.length - 1]?.tick;
		if (oldestShown == null || loadingPage) return;
		setLoadingPage(true);
		try {
			const { entries, hasMore } = await fetchOlderFeed(oldestShown, FEED_PAGE_SIZE, actionFilter || null);
			if (entries.length === 0) {
				setHasMoreOlder(false);
			} else {
				setArchivedPages((prev) => [...prev, entries.slice().reverse()]);
				setHasMoreOlder(hasMore);
				setPageIndex(nextIndex);
			}
		} catch {
			// engine unreachable; leave the button so the user can retry
		} finally {
			setLoadingPage(false);
		}
	};

	const handleNewerGroup = () => setLongTermIndex((i) => Math.max(0, i - 1));
	const handleOlderGroup = () => setLongTermIndex((i) => Math.min(longTermGroups.length - 1, i + 1));

	const handleFilterChange = (action: string) => {
		setReaction(null);
		setActionFilter(action);
		setArchivedPages([]);
		setPageIndex(0);
		setHasMoreOlder(true);
	};

	const latestEntry = state.shortTermMemory[state.shortTermMemory.length - 1];
	const handleSelectCreation = (id: string) => {
		setSelectedCreation({ id });
		setOpenSection("creations");
	};

	const handleOpenLatest = () => {
		setSelectedCreation(null);
		handleFilterChange("");
		setOpenSection("feed");
	};

	const handleShowReaction = async (foundAt: number) => {
		const live = [...state.shortTermMemory].slice(-FEED_PAGE_SIZE).reverse();
		const oldestLive = live[live.length - 1]?.tick;
		if (oldestLive == null) return;
		try {
			// Everything from the live page down to the moment itself, so paging on from there stays gapless.
			const older = foundAt < oldestLive ? await fetchOlderFeed(oldestLive, oldestLive - foundAt + FEED_PAGE_SIZE) : null;
			const archived = older ? [...older.entries].reverse() : [];
			const target = [...live, ...archived].findLast((e) => e.tick > foundAt)?.tick ?? foundAt;
			const pages: MemoryEntry[][] = [];
			for (let i = 0; i < archived.length; i += FEED_PAGE_SIZE) pages.push(archived.slice(i, i + FEED_PAGE_SIZE));
			handleFilterChange("");
			setArchivedPages(pages);
			setHasMoreOlder(older?.hasMore ?? true);
			setPageIndex(pages.findIndex((page) => page.some((e) => e.tick === target)) + 1);
			setSelectedCreation(null);
			setOpenSection("feed");
			setReaction({ foundAt, target });
		} catch {
			// engine unreachable; the link stays, user can retry
		}
	};

	const handleDeleteMessage = async (id: string) => {
		setDeletingMessageId(id);
		try {
			await deleteMessage(id);
			setState((prev) => (prev ? { ...prev, messages: prev.messages.filter((m) => m.id !== id) } : prev));
		} catch {
			// engine unreachable; message stays, user can retry
		} finally {
			setDeletingMessageId(null);
		}
	};

	// One sign per cycle, as the engine enforces it.
	const cycleNow = toNoviTime(state.tick).cycle;
	const signUsedThisCycle = state.lastSignAtTick != null && toNoviTime(state.lastSignAtTick).cycle === cycleNow;

	const handleLeaveSign = async (id: string, kind: SignKind) => {
		setSigningMessageId(id);
		try {
			await leaveSign(id, kind);
			setState(await fetchState());
		} catch {
			// engine unreachable or sign refused; the next poll shows what is true
		} finally {
			setSigningMessageId(null);
		}
	};

	const sectionProps = (id: SectionId) => ({
		open: openSection === id,
		onToggle: () => {
			setSelectedCreation(null);
			setReaction(null);
			setOpenSection((current) => (current === id ? null : id));
		}
	});

	return (
		<div className={openSection ? "layout layout-sidebar-open" : "layout"}>
			<main className="stage">
				<InfoBar
					name={state.name}
					status={
						state.isAsleep ? (
							<>
								🌙 {t.wakesIn} {sleepRemainingTicks} {t.ticks}
								<button className="wake-up" onClick={() => void handleWakeUp()} disabled={wakingUp}>
									{t.wakeUp}
								</button>
							</>
						) : (
							zoneName(state.zoneId)
						)
					}
					timeLabel={`${noviTimeLabel(state.tick)}/${TICKS_PER_CYCLE}`}
					cycleProgress={toNoviTime(state.tick).tick / TICKS_PER_CYCLE}
					feelingsTitle={t.feelings}
					feelings={[
						moodGauge(t.mood, state.feelings.mood),
						energyGauge(t.energy, state.feelings.energy),
						boredomGauge(t.boredom, state.feelings.boredom)
					]}
					needsTitle={t.needs}
					needs={Object.entries(state.needs).map(([key, value]) => needGauge(key, NEED_LABELS[lang][key] ?? key, value))}
				/>
				<WorldView
					zoneId={state.zoneId}
					mood={state.feelings.mood}
					energy={state.feelings.energy}
					zoneLabel={zoneName}
					creations={state.creations.map((c) => ({ id: c.id, zoneId: c.zoneId, name: lang === "de" ? c.nameDe : c.name }))}
					selectedCreationId={selectedCreation?.id ?? null}
					onSelectCreation={handleSelectCreation}
				/>
				<div className="latest-slot">
					{latestEntry && (
						<button key={latestEntry.tick} className="latest" onClick={handleOpenLatest}>
							<span className="latest-meta">
								{noviTimeLabel(latestEntry.tick)} · <span className="feed-action">{actionLabel(latestEntry.action)}</span>
							</span>
							<span className="latest-text">"{lang === "de" ? latestEntry.reasonDe : latestEntry.reason}"</span>
						</button>
					)}
				</div>
			</main>

			<aside className="sidebar">
				<SidebarSection title={t.creations} count={state.creations.length} {...sectionProps("creations")}>
					<CreationsPanel selected={selectedCreation} creations={state.creations} log={creationLog} lang={lang} zoneName={zoneName} timeLabel={noviTimeLabel} />
				</SidebarSection>
				<SidebarSection title={t.messages} count={state.messages.length} {...sectionProps("messages")}>
					{signUsedThisCycle && state.messages.length > 0 && (
						<p className="day-card-label">
							{t.nextSign} {cycleNow + 1}
						</p>
					)}
					<ul className="longterm">
						{[...state.messages]
							.sort((a, b) => b.tick - a.tick)
							.map((m) => (
								<li key={m.id} className="message-entry">
									<div>
										<p className="feed-stats">
											<span className="feed-tick">{noviTimeLabel(m.tick)}</span>
										</p>
										<p>{lang === "de" ? m.textDe : m.text}</p>
										{m.sign ? (
											<p className="message-sign" title={SIGNS[lang][m.sign.kind].hint}>
												{SIGNS[lang][m.sign.kind].label} ·{" "}
												{m.sign.foundAtTick === null ? (
													t.signNotFound
												) : (
													<button title={t.showReaction} onClick={() => void handleShowReaction(m.sign!.foundAtTick!)}>
														{t.signFound}: {noviTimeLabel(m.sign.foundAtTick)} →
													</button>
												)}
											</p>
										) : (
											!signUsedThisCycle && (
												<div className="sign-buttons">
													{SIGN_KINDS.map((kind) => (
														<button key={kind} title={SIGNS[lang][kind].hint} onClick={() => void handleLeaveSign(m.id, kind)} disabled={signingMessageId !== null}>
															{SIGNS[lang][kind].label}
														</button>
													))}
												</div>
											)
										)}
									</div>
									<button className="delete-message" onClick={() => void handleDeleteMessage(m.id)} disabled={deletingMessageId === m.id}>
										{t.deleteMessage}
									</button>
								</li>
							))}
						{state.messages.length === 0 && <li className="status-message">{t.noMessages}</li>}
					</ul>
				</SidebarSection>
				<SidebarSection title={t.feed} {...sectionProps("feed")}>
					<select className="feed-filter" value={actionFilter} onChange={(e) => handleFilterChange(e.target.value)}>
						<option value="">{t.allActions}</option>
						{Object.keys(ACTION_LABELS[lang]).map((action) => (
							<option key={action} value={action}>
								{actionLabel(action)}
							</option>
						))}
					</select>
					<ul className="feed">
						{currentFeedPage.map((entry) => (
							<li
								key={entry.tick}
								ref={entry.tick === reaction?.target ? reactionRef : undefined}
								className={entry.tick === reaction?.target || entry.tick === reaction?.foundAt ? "feed-highlight" : undefined}
							>
								<span className="feed-tick">{noviTimeLabel(entry.tick)}</span>{" "}
								<span className="feed-zone">{zoneName(entry.zoneId)}</span>{" "}
								<span className="feed-action">
									{actionLabel(entry.action)}
									{entry.target && entry.action !== "move" && ZONE_NAMES[lang][entry.target] ? ` → ${zoneName(entry.target)}` : ""}
								</span>
								<p className="feed-reason">"{lang === "de" ? entry.reasonDe : entry.reason}"</p>
								<p className="feed-outcome">{lang === "de" ? entry.outcomeDe : entry.outcome}</p>
								{entry.needs && entry.feelings && (
									<p className="feed-stats">
										{Object.entries(entry.needs)
											.map(([key, value]) => `${NEED_LABELS[lang][key] ?? key} ${value.toFixed(2)}`)
											.join(" · ")}
										{" — "}
										{t.mood} {entry.feelings.mood.toFixed(2)} · {t.energy} {entry.feelings.energy.toFixed(2)} · {t.boredom} {(entry.feelings.boredom ?? 0).toFixed(2)}
									</p>
								)}
							</li>
						))}
						{currentFeedPage.length === 0 && <li className="status-message">{t.noMemories}</li>}
					</ul>
					<div className="feed-pager">
						<button onClick={handlePrevPage} disabled={pageIndex === 0}>
							← {t.prevPage}
						</button>
						<span className="feed-pager-label">
							{t.pageOf} {pageIndex + 1}
						</span>
						<button onClick={() => void handleNextPage()} disabled={loadingPage || !canGoOlder}>
							{loadingPage ? t.loadingPage : `${t.nextPage} →`}
						</button>
					</div>
				</SidebarSection>
				<SidebarSection title={t.longTerm} {...sectionProps("longTerm")}>
					{currentLongTermGroup && (
						<p className="day-card-label">
							{noviTimeLabel(currentLongTermGroup.sleptAtTick)}
						</p>
					)}
					<ul className="longterm">
						{(currentLongTermGroup?.entries ?? []).map((m, i) => (
							<li key={i}>{lang === "de" ? m.summaryDe : m.summary}</li>
						))}
						{longTermGroups.length === 0 && <li className="status-message">{t.noLongTerm}</li>}
					</ul>
					{longTermGroups.length > 1 && (
						<div className="feed-pager">
							<button onClick={handleNewerGroup} disabled={clampedGroupIndex === 0}>
								← {t.newerGroup}
							</button>
							<span className="feed-pager-label">
								{clampedGroupIndex + 1}/{longTermGroups.length}
							</span>
							<button onClick={handleOlderGroup} disabled={clampedGroupIndex === longTermGroups.length - 1}>
								{t.olderGroup} →
							</button>
						</div>
					)}
				</SidebarSection>
				<SidebarSection title={t.personality} {...sectionProps("personality")}>
					{Object.entries(state.personalityTraits).map(([key, value]) => (
						<Bar key={key} label={TRAIT_LABELS[lang][key as PersonalityTraitKey] ?? key} value={value} />
					))}
					<ul className="longterm">
						{state.personality.map((p, i) => (
							<li key={i}>{lang === "de" ? p.noteDe : p.note}</li>
						))}
						{state.personality.length === 0 && <li className="status-message">{t.noPersonality}</li>}
					</ul>
				</SidebarSection>
			</aside>

			<button className="settings-button" popoverTarget="settings" aria-label={t.settings} title={t.settings}>
				⚙
			</button>
			<div id="settings" popover="auto" className="settings">
				<h2>{t.settings}</h2>
				<div className="settings-row">
					<label htmlFor="tick-speed">{t.speed}</label>
					<input
						id="tick-speed"
						type="range"
						min={5}
						max={600}
						step={5}
						value={tickSeconds ?? 60}
						onChange={(e) => {
							adjustingSpeed.current = true;
							setTickSeconds(Number(e.target.value));
						}}
						onMouseUp={(e) => void handleSpeedCommit(Number((e.target as HTMLInputElement).value))}
						onTouchEnd={(e) => void handleSpeedCommit(Number((e.target as HTMLInputElement).value))}
						onKeyUp={(e) => void handleSpeedCommit(Number((e.target as HTMLInputElement).value))}
					/>
					<span className="settings-value">
						{tickSeconds == null ? "…" : tickSeconds < 60 ? `${tickSeconds}s` : `${(tickSeconds / 60).toFixed(tickSeconds % 60 === 0 ? 0 : 1)}min`}
					</span>
				</div>
				<div className="settings-row">
					<span>{t.language}</span>
					{langToggle}
				</div>
			</div>
		</div>
	);
}

export default App;
