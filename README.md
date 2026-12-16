# Novi

Novi ist eine kleine, abgespacte, nicht-menschliche Welt, in der eine KI-Entität (**N-0**) eigenständig lebt — angetrieben von eigenen Bedürfnissen statt von Prompts. Die Welt läuft lokal und tickt unabhängig davon, ob jemand zuschaut.

Architektur-Prinzip: getrennte Systeme **Geist** (N-0: Bedürfnisse, Gefühle, Erinnerungen, Entscheidungen) und **Welt** (Orte, erlaubte Handlungen, die die Welt validiert und vollzieht). Zyklus pro Tick: **Sense → Feel → Decide → Speak**, einmal pro Tag zusätzlich **Sleep**.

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

Viewer öffnet unter der von Vite ausgegebenen URL (Standard http://localhost:5173) und pollt die Engine unter http://localhost:4310/state.

Die Engine tickt weiter, solange der Prozess läuft — unabhängig davon, ob der Viewer geöffnet ist. Beim Neustart liest sie `data/state.json` und macht dort weiter, wo N-0 aufgehört hat.
