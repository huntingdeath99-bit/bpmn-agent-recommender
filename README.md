# BPMN 2.0 → AI-Agent Architecture Recommender

Interaktiver Software-Prototyp im Rahmen einer Bachelorarbeit zur systematischen Ableitung von **KI-Agenten- und Automatisierungsarchitekturen** direkt aus **BPMN-2.0-Geschäftsprozessmodellen** (OMG-Standard).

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

*(Alternativ für einen Production-Build: `npm run build && npm start`)*

---

## Funktionsumfang

1. **BPMN 2.0 Prozess-Modeler (`bpmn-js`):**
   * Modellierung mit **8 herstellerneutralen OMG-BPMN-2.0-Bausteinen** (Prozessauslöser, Menschliche Aufgaben, XOR-/AND-Gateways, Freigabe/Prüfschritt, Informationssystem).
   * Drei enthaltene Beispielprozesse (*Rechnungseingang*, *Technischer Kundenservice & Ticket-Triage*, *Angebotskalkulation & Sonderfreigabe*).
   * Standardkonformer **`.bpmn`-XML-Export** inkl. benutzerdefiniertem `kmu:*`-Moddle-Schema sowie automatischer Sicherung im Browser (`localStorage`).

2. **Wissenschaftliche 2-Stufen-Kriterienlogik (K1–K11, R1–R7, Dimensionen A–D):**
   * **Kriterien K1–K11:** Variabilität/Determinismus (K1), Datenstruktur (K2), Wissensintensität (K3), Aufgabenkomplexität (K4), automatisch berechneter Engpass-Status (K5), automatisch extrahierte BPMN-Topologie inkl. Zyklen/AND/XOR/Merge (K6), Entscheidungs- & Fehlerrisiko (K7), Datensouveränität & Security (K8), Empathie & Ermessen (K9), SLA/Zeitkritikalität (K10) und Fallvolumen (K11).
   * **Stufe 1 – Gatekeeper & Hard Constraints (R1–R7):** Verbindliche Ausschluss- und Schutzregeln vor dem Scoring (Anti-Overkill R1, Bottleneck Relocation R2, Empathie R3, High-Stakes/Accountability R4, Komplexitätszerlegung R5, Datensouveränität/PII R6, Long-Tail-Warnung R7).
   * **Stufe 2 – 4-Dimensionales Matching:**
     * *Dimension A:* Weighted Sum Model (WSM) über alle zulässigen Ziel-Architekturen (`BPMS`, `RPA`, `Only Human`, `Single Agent`, `Multi-Agent`, `HITL: Agent-Assisted (A4)`, `HITL: Human-Driven (A5)`) inkl. **Human Agency Scale (A1–A5)**.
     * *Dimension B:* Ableitung des Multi-Agent-Orchestrierungsmusters aus K6 (`Sequential`, `Parallel`, `Routing/Triage`, `Managerial/Hierarchical`, `Verification/Debate`).
     * *Dimension C:* Kontextabhängige Architektur-Add-ons (`RAG`, `CP5-Kontrollen`, `CRUDA-Archivierung`, `On-Premise / Open-Weight-LLM + PII-Schutz`, `Audit-Trail & XAI`).
     * *Dimension D:* Latenz-Kosten-Strategie ($\min(\hat{L}_i + \lambda C_i)$) mit Low-Latency- vs. kostenoptimierten Batch-Modellen sowie synchronem vs. asynchronem HITL.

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
