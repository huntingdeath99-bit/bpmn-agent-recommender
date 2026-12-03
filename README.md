# BPMN 2.0 → AI-Agent Architecture Recommender

Software-Prototyp im Rahmen einer Bachelorarbeit zur systematischen Ableitung von **KI-Agenten- und Automatisierungsarchitekturen** direkt aus **BPMN-2.0-Geschäftsprozessmodellen**.

Die Anwendung läuft **100 % lokal im Browser (Zero-Config)** ohne externe Datenbank, Cloud-Abhängigkeit oder KI-API-Schlüssel.

---

## Schnellstart (Lokal ausführen)

**Voraussetzung:** [Node.js](https://nodejs.org/) (ab Version 20)

```bash
# 1. Abhängigkeiten installieren
npm install

# 2. Lokalen Entwicklungsserver starten
npm run dev
```

Anschließend im Browser öffnen: **[http://localhost:3000](http://localhost:3000)**

---

## Tech-Stack & Projektstruktur

* **Framework:** Next.js 16.5, React 19, TypeScript (strict), Tailwind CSS v4
* **BPMN-Modellierung:** `bpmn-js` (OMG BPMN 2.0)
* **State & Persistenz:** Zustand (`localStorage`)

```text
src/
├── app/                   # Next.js App Router (Layout, Hauptseite, Dark-Cyber-Styling)
├── components/            # Header, Sidebar, Canvas (bpmn-js), Inspector, ExecutivePanel
├── data/                  # 8 BPMN-2.0-Bausteine & 3 Beispielvorlagen
├── lib/
│   ├── bpmnAdapter.ts     # kmu:*-Moddle-Schema & automatische K5/K6-Graph-Analyse
│   └── recommenderEngine.ts # 2-Stufen-Empfehlungslogik (R1–R7, WSM, Dim. A–D)
├── store/                 # Zustand-Store & .bpmn-Export
└── types/                 # Zentrale TypeScript-Datenmodelle
```
