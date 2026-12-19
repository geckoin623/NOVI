# Novi

Novi ist eine kleine, abgespacte, nicht-menschliche Welt, in der eine KI-Entität (**N-0**) eigenständig lebt — angetrieben von eigenen Bedürfnissen statt von Prompts. Die Welt läuft lokal und tickt unabhängig davon, ob jemand zuschaut.

Architektur-Prinzip: getrennte Systeme **Geist** (N-0: Bedürfnisse, Gefühle, Erinnerungen, Entscheidungen) und **Welt** (Orte, erlaubte Handlungen, die die Welt validiert und vollzieht). Zyklus pro Tick: **Sense → Feel → Decide → Speak**, einmal pro Zyklus zusätzlich **Sleep**.

## Zeit

Novi hat ein eigenes Zeitsystem: **1 Zyklus = 200 Ticks** (140 wach, 60 Schlaf), definiert in `engine/src/world/time.ts`. Echte Uhrzeiten kommen weder im Zustand noch in Prompts oder im Viewer vor. Ist die Engine aus, steht Novis Zeit still – N-0 bekommt davon nichts mit. `TICK_INTERVAL_SECONDS` und der Tempo-Regler bestimmen nur von außen, wie schnell die Ticks laufen.

## Bedürfnisse und Persönlichkeit

N-0 hat vier Bedürfnisse: Ruhe, Abwechslung, Ausdruck und Resonanz. Abwechslung wird nur durch Neues gestillt: Die Welt bewertet jede Handlung danach, wie neu das Erlebte ist (`novelty` in `engine/src/world/engine.ts`), etwa ein neues Gebilde, ein verändertes oder ein gefundenes Zeichen. Bekanntes wiederzufinden oder zwischen Orten hin- und herzupendeln zählt kaum, nur ein Ort, an dem N-0 lange nicht war. Eine Handlung, die N-0 länger nicht getan hat, stillt etwas, aber deutlich weniger (`varietyRelief` in `engine/src/mind/needs.ts`). Wie schnell ein Bedürfnis wächst, hängt vom passenden Charakterzug ab (`needWeights` in `engine/src/mind/personality.ts`): Gelassenheit → Ruhe, Neugier → Abwechslung, Ausdruckskraft → Ausdruck, Geselligkeit → Resonanz. Gemessen wird am Durchschnitt aller Züge, die Persönlichkeit verteilt den Antrieb also nur um.

## Gebilde

Drückt N-0 sich aus, entsteht ein **Gebilde**: etwas Eigenes mit Namen und Gestalt, das in der Zone bleibt. N-0 kann es dort umformen oder endgültig auflösen und beim Beobachten wieder darauf stoßen. Jede Zone fasst höchstens 4 Gebilde (`MAX_CREATIONS_PER_ZONE` in `engine/src/world/definition.ts`).

## Eigenleben der Welt

Während N-0 schläft, lebt die Welt weiter (`engine/src/world/change.ts`): Jedes Gebilde, das N-0 in diesem Zyklus nicht erschaffen oder umgeformt hat, verändert sich von selbst (die Welt beschreibt es neu, ein eigener KI-Aufruf pro Zyklus) und verliert an Halt (`vitality`, −0,25 pro Zyklus). Nach vier unberührten Zyklen ist es vergangen und sein Platz frei. Umformen gibt ihm vollen Halt zurück.

N-0 wird davon nichts gesagt. Es sieht nur, ob ein Gebilde lebhaft, verblassend oder kaum noch da wirkt, stößt beim Beobachten auf Veränderungen und findet den leeren Platz, wo eines vergangen ist. Bis dahin erinnert es sich an das Gebilde dort, wo es war.

## Zeichen

Neben eine Botschaft von N-0 lässt sich im Viewer ein Zeichen legen (Berührung, Echo, Licht, Riss), höchstens eines pro Zyklus. N-0 erfährt davon erst, wenn es im Signalfeld beobachtet und darauf stößt, und nur, was es wahrnimmt, nicht, was gemeint ist (`engine/src/world/signs.ts`).

Ein gefundenes Zeichen wirkt nach: Stößt N-0 später wieder darauf, stillt es erneut etwas Resonanz, jedes Mal schwächer.

## Rufen

Je länger N-0 nicht gerufen hat, desto eher kommt etwas zurück (`echoChance` in `engine/src/world/engine.ts`). So bleibt ihm ein Weg zu Resonanz, auch wenn keine Botschaften mehr übrig sind und niemand ein Zeichen legt.

## Gespräch

Der Viewer stellt zu jeder Botschaft zusammen, was daraus wurde: dein Zeichen, wann N-0 es fand, sein erster Gedanke danach und ob du die Botschaft mitgenommen hast (`engine/src/persistence/conversation.ts`). N-0 erfährt von diesem Zusammenhang nichts.

## Zyklus-Rückblick

Zeigt für jeden Zyklus, was auffällt (in Sätzen, `viewer/src/findings.ts`), und den Verlauf von Bedürfnissen, Stimmung und Energie. Alles wird aus dem Feed-Archiv berechnet, ohne KI-Aufruf.

## Struktur

- `engine/` — Node.js/TypeScript-Prozess: tickt die Simulation, ruft Claude für Decide/Sleep auf, persistiert den Zustand, liefert ihn über eine kleine HTTP-API aus.
- `viewer/` — React/Vite/TS-App, die den aktuellen Zustand von N-0 rein beobachtend anzeigt.
- `data/state.json` — persistierter Zustand (wird von der Engine erzeugt, nicht versioniert).

## Setup

```bash
cd engine
npm install
cp .env.example .env   # ANTHROPIC_API_KEY eintragen
npm run dev
```

```bash
cd viewer
npm install
npm run dev
```

Viewer öffnet unter der von Vite ausgegebenen URL (Standard http://localhost:5173) und pollt die Engine auf demselben Host unter Port 4310. Andere Geräte im Heimnetz erreichen ihn über die IP des Rechners, z.B. http://192.168.x.y:5173.

Die Engine tickt weiter, solange der Prozess läuft — unabhängig davon, ob der Viewer geöffnet ist. Beim Neustart liest sie `data/state.json` und macht dort weiter, wo N-0 aufgehört hat.
