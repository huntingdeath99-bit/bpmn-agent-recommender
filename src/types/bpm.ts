// ─── Process Step Categories & Metadata ──────────────────────────────────────
//
// The diagram itself is standard BPMN 2.0 (bpmn-js). Each analysed BPMN element
// carries a business "subType" (kmu:subType) from which the engine category is
// derived, plus the cost / risk attributes below (kmu:* extension attributes).

export type NodeCategory = 'trigger' | 'manual_task' | 'logic_gate' | 'system_sink';

export type CanonicalNodeSubType =
  | 'event_input'
  | 'scheduled'
  | 'manual_task'
  | 'decision_branch'
  | 'inclusive_gateway'
  | 'parallel_gateway'
  | 'approval'
  | 'info_system';

export type NodeSubType =
  | CanonicalNodeSubType
  // Legacy aliases kept for 100% backward compatibility with existing .bpmn XML files & presets
  | 'email_inbox'
  | 'web_form'
  | 'phone_call'
  | 'file_upload'
  | 'data_entry'
  | 'document_check'
  | 'research'
  | 'communication'
  | 'manual_transfer'
  | 'calculation'
  | 'quality_gate'
  | 'compliance_check'
  | 'erp_sap'
  | 'crm_system'
  | 'dms_archive'
  | 'database'
  | 'external_api';

export function normalizeSubType(subType: NodeSubType): CanonicalNodeSubType {
  switch (subType) {
    case 'event_input':
    case 'email_inbox':
    case 'web_form':
    case 'phone_call':
    case 'file_upload':
      return 'event_input';
    case 'scheduled':
      return 'scheduled';
    case 'manual_task':
    case 'data_entry':
    case 'document_check':
    case 'research':
    case 'communication':
    case 'manual_transfer':
    case 'calculation':
      return 'manual_task';
    case 'decision_branch':
      return 'decision_branch';
    case 'inclusive_gateway':
      return 'inclusive_gateway';
    case 'parallel_gateway':
      return 'parallel_gateway';
    case 'approval':
    case 'quality_gate':
    case 'compliance_check':
      return 'approval';
    case 'info_system':
    case 'erp_sap':
    case 'crm_system':
    case 'dms_archive':
    case 'database':
    case 'external_api':
      return 'info_system';
  }
}

export const SUBTYPE_CATEGORY: Record<NodeSubType, NodeCategory> = {
  event_input: 'trigger',
  email_inbox: 'trigger',
  web_form: 'trigger',
  phone_call: 'trigger',
  file_upload: 'trigger',
  scheduled: 'trigger',
  manual_task: 'manual_task',
  data_entry: 'manual_task',
  document_check: 'manual_task',
  research: 'manual_task',
  communication: 'manual_task',
  manual_transfer: 'manual_task',
  calculation: 'manual_task',
  approval: 'manual_task',
  quality_gate: 'manual_task',
  compliance_check: 'manual_task',
  decision_branch: 'logic_gate',
  inclusive_gateway: 'logic_gate',
  parallel_gateway: 'logic_gate',
  info_system: 'system_sink',
  erp_sap: 'system_sink',
  crm_system: 'system_sink',
  dms_archive: 'system_sink',
  database: 'system_sink',
  external_api: 'system_sink',
};

export const SUBTYPE_LABELS: Record<NodeSubType, string> = {
  event_input: 'Ereignis- / Dateneingang',
  email_inbox: 'Ereignis- / Dateneingang',
  web_form: 'Ereignis- / Dateneingang',
  phone_call: 'Ereignis- / Dateneingang',
  file_upload: 'Ereignis- / Dateneingang',
  scheduled: 'Zeitgesteuerter Start',
  manual_task: 'Manuelle Aufgabe',
  data_entry: 'Manuelle Aufgabe',
  document_check: 'Manuelle Aufgabe',
  research: 'Manuelle Aufgabe',
  communication: 'Manuelle Aufgabe',
  manual_transfer: 'Manuelle Aufgabe',
  calculation: 'Manuelle Aufgabe',
  approval: 'Freigabe',
  decision_branch: 'Entscheidung (XOR)',
  inclusive_gateway: 'Inklusive Auswahl (OR)',
  parallel_gateway: 'Parallelisierung (AND)',
  quality_gate: 'Freigabe',
  compliance_check: 'Freigabe',
  info_system: 'System / Automatik',
  erp_sap: 'System / Automatik',
  crm_system: 'System / Automatik',
  dms_archive: 'System / Automatik',
  database: 'System / Automatik',
  external_api: 'System / Automatik',
};

export type DataStructure = 'structured' | 'semi_structured' | 'unstructured';
export type ErrorTolerance = 'high' | 'medium' | 'critical_zero_tolerance';
export type DataSensitivity = 'public' | 'internal' | 'strictly_confidential_pii';
export type Scale1to5 = 1 | 2 | 3 | 4 | 5;
export type SlaMode = 'realtime' | 'batch';

export interface BPMNodeAttributes {
  // Basis- & Kriterien-Attribute (K1–K11)
  dataStructure: DataStructure; // K2: Daten-Unstrukturiertheit
  frequencyPerDay: number; // K11: Fallvolumen / Ausführungszahl
  durationMinutes: number; // K5-Basis: Bearbeitungsdauer in Minuten (für Tageslast & Engpass)
  errorTolerance: ErrorTolerance; // K7: Fehlerkritikalität / High-Stakes
  dataSensitivity: DataSensitivity; // K8: Datensouveränität & Security / PII
  determinismLevel: Scale1to5; // K1: 1 = vollständig deterministisch/skriptbar, 5 = hochvariabel/offen
  knowledgeIntensity: Scale1to5; // K3: Richtlinien-/Dokumentenabgleich (RAG-Trigger)
  taskComplexity: Scale1to5; // K4: 1 = einfache Eingabe, 5 = hochkomplexe Entscheidung
  empathyRequirement: Scale1to5; // K9: menschliches Ermessen, Empathie, sensible Interaktion
  slaMode: SlaMode; // K10: Zeitkritikalität / Synchronität ('realtime' | 'batch')
}

/** Automatisch aus dem BPMN-Graphen abgeleitete Metriken (K5 Engpass & K6 Topologie). */
export interface GraphNodeMetrics {
  /** K5: Tägliche Arbeitslast in Minuten (frequencyPerDay * durationMinutes) */
  dailyWorkloadMinutes: number;
  /** K5: Gehört zum obersten Auslastungs-Segment im Prozess */
  isBottleneck: boolean;
  /** K5: Nicht-Engpass direkt vor einem manuellen Engpass (Bottleneck-Relocation-Risiko, R2) */
  precedesManualBottleneck: boolean;
  /** K6: Liegt in einer Nacharbeitsschleife / Zyklus (Zykluserkennung via Tiefensuche / DFS) */
  isInCycle: boolean;
  /** K6: Paralleles Gateway (AND-Split/Join) oder direkt benachbart */
  hasParallelGateway: boolean;
  /** K6: Exklusives/Inklusives Routing-Gateway (XOR/OR) oder direkt benachbart */
  hasXorGateway: boolean;
  /** K6: Merge-Knoten mit Fan-In >= 2 */
  isMergeNode: boolean;
}

export type BPMNodeData = {
  label: string;
  category: NodeCategory;
  subType: NodeSubType;
  attributes: BPMNodeAttributes;
  // Populated by recommender engine after evaluation
  agentRecommendation?: AgentRecommendation;
};

/** An analysed process step, extracted from a BPMN element. */
export interface BPMFlowNode {
  id: string;
  /** BPMN element type, e.g. `bpmn:UserTask` */
  bpmnType: string;
  position: { x: number; y: number };
  size: { width: number; height: number };
  data: BPMNodeData;
  /** Automatisch berechnete Graph-Metriken (K5 & K6) */
  graphMetrics?: GraphNodeMetrics;
}

/** Directed connection between analysed steps (sequence/message flow, data association). */
export interface ProcessEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

// ─── Agent Archetypes & Evaluation Output ────────────────────────────────────

export type AgentArchetype =
  | 'none'
  | 'intake_classifier'
  | 'extractor_transformer'
  | 'knowledge_rag_agent'
  | 'decision_copilot_hitl'
  | 'autonomous_action_agent'
  | 'rpa_ui_bridge'
  | 'supervisor_orchestrator';

export const AGENT_ARCHETYPE_EMOJI: Record<AgentArchetype, string> = {
  none: '⚙️',
  intake_classifier: '📥',
  extractor_transformer: '🔍',
  knowledge_rag_agent: '📚',
  decision_copilot_hitl: '👤',
  autonomous_action_agent: '🤖',
  rpa_ui_bridge: '🖥️',
  supervisor_orchestrator: '🎯',
};

// ─── Actor / Border Classification (Mensch vs. Maschine / Software vs. KI) ────

export type ActorBorderKind =
  | 'actor_human' // Blau: Mensch / Manuelle Tätigkeit / Freigabe
  | 'actor_software' // Grün: Klassische Software / IT-System / Regel-Engine
  | 'actor_hybrid' // Gold/Amber: Mensch + KI (Human-in-the-Loop)
  | 'actor_ai'; // Violett/Cyan: Autonomer KI-Agent

export type ExecutionMode = 'human_only' | 'hybrid_hitl' | 'ai_autonomous';

export interface ExecutionModeInfo {
  mode: ExecutionMode;
  borderKind: ActorBorderKind;
  shortLabel: string;
  detailLabel: string;
  description: string;
  color: string;
}

export function getExecutionModeInfo(
  node: Pick<BPMFlowNode, 'bpmnType' | 'data'>,
  rec?: AgentRecommendation
): ExecutionModeInfo {
  const { bpmnType } = node;

  // 1. Before evaluation (Ist-Zustand): derive execution role directly from the official OMG BPMN 2.0 type
  if (!rec) {
    switch (bpmnType) {
      case 'bpmn:ManualTask':
        return {
          mode: 'human_only',
          borderKind: 'actor_human',
          shortLabel: '✋ Manual Task (Ohne System)',
          detailLabel: 'Ist-Zustand: Rein manuelle Tätigkeit (ohne IT-System)',
          description:
            'Physische oder rein manuelle Ausführung komplett ohne IT- oder Software-Unterstützung (blauer Rahmen).',
          color: '#2563eb',
        };
      case 'bpmn:UserTask':
        return {
          mode: 'human_only',
          borderKind: 'actor_human',
          shortLabel: '👤 User Task (Mensch + System)',
          detailLabel: 'Ist-Zustand: Menschliche Aufgabe mit Systemunterstützung',
          description:
            'Mitarbeitende bearbeiten diesen Schritt mithilfe einer Software-Anwendung, z. B. Formular, ERP oder Portal (blauer Rahmen).',
          color: '#2563eb',
        };
      case 'bpmn:SendTask':
        return {
          mode: 'human_only',
          borderKind: 'actor_human',
          shortLabel: '✉️ Send Task (Nachricht senden)',
          detailLabel: 'Ist-Zustand: Nachrichtenversand an externe Empfänger',
          description:
            'Versand einer Nachricht (z. B. E-Mail oder Rückmeldung) an externe Beteiligte — im Ist-Zustand manuell oder teilautomatisiert (blauer Rahmen).',
          color: '#2563eb',
        };
      case 'bpmn:Task':
        return {
          mode: 'human_only',
          borderKind: 'actor_human',
          shortLabel: '👤 Allgemeiner Task',
          detailLabel: 'Ist-Zustand: Unspezifizierte Aufgabe',
          description:
            'Allgemeine Aktivität — über das Schraubenschlüssel-Symbol auf dem Canvas präzisieren (z. B. User, Manual oder Service Task).',
          color: '#2563eb',
        };
      case 'bpmn:ServiceTask':
        return {
          mode: 'ai_autonomous',
          borderKind: 'actor_software',
          shortLabel: '⚙️ Service Task (IT-Service / API)',
          detailLabel: 'Ist-Zustand: Automatisierter IT-Service / API-Aufruf',
          description:
            'Vollautomatisierte Ausführung durch eine externe Software, Anwendung oder Schnittstelle ohne menschliches Zutun (grüner Rahmen).',
          color: '#059669',
        };
      case 'bpmn:BusinessRuleTask':
        return {
          mode: 'ai_autonomous',
          borderKind: 'actor_software',
          shortLabel: '📋 Business Rule Task (Regel-Engine)',
          detailLabel: 'Ist-Zustand: Automatisierte Regel- / System-Freigabe',
          description:
            'Automatisierte Auswertung definierter Geschäftsregeln oder System-Freigaben über eine Regel-Engine (grüner Rahmen).',
          color: '#059669',
        };
      case 'bpmn:ScriptTask':
        return {
          mode: 'ai_autonomous',
          borderKind: 'actor_software',
          shortLabel: '📜 Script Task (Engine-Skript)',
          detailLabel: 'Ist-Zustand: Eingebettetes Prozess-Skript',
          description:
            'Automatisiertes Skript, das direkt innerhalb der Prozess-Engine ausgeführt wird (grüner Rahmen).',
          color: '#059669',
        };
      case 'bpmn:DataStoreReference':
        return {
          mode: 'ai_autonomous',
          borderKind: 'actor_software',
          shortLabel: '🗄️ Datenspeicher (Datenbank)',
          detailLabel: 'Ist-Zustand: Persistente Datenbank / Datenquelle',
          description:
            'Dauerhafter Datenspeicher bzw. Datenbank, auf die verbundene Prozessschritte lesend oder schreibend zugreifen (grüner Rahmen).',
          color: '#059669',
        };
      case 'bpmn:ReceiveTask':
        return {
          mode: 'ai_autonomous',
          borderKind: 'actor_software',
          shortLabel: '📩 Receive Task (Nachricht empfangen)',
          detailLabel: 'Ist-Zustand: Passiver Nachrichteneingang',
          description:
            'Wartet auf den technischen Eingang einer externen Nachricht, bevor der Prozess weiterläuft (grüner Rahmen).',
          color: '#059669',
        };
      default:
        break;
    }

    if (bpmnType.endsWith('Gateway')) {
      return {
        mode: 'human_only',
        borderKind: 'actor_human',
        shortLabel: '◇ BPMN-Gateway (Steuerung)',
        detailLabel: 'Ist-Zustand: Kontrollfluss-Verzweigung / Zusammenführung',
        description: 'Steuert die Verzweigung oder Zusammenführung (XOR / OR / AND) im Prozessfluss (blauer Rahmen).',
        color: '#2563eb',
      };
    }

    return {
      mode: 'ai_autonomous',
      borderKind: 'actor_software',
      shortLabel: '⚡ Prozess-Ereignis (Trigger)',
      detailLabel: 'Ist-Zustand: Auslösendes oder eintretendes Ereignis',
      description:
        'Eingehendes oder auslösendes Ereignis (Nachricht, Zeitplan, Signal oder Fehler) im Prozessfluss (grüner Rahmen).',
      color: '#059669',
    };
  }

  // 2. In Evaluation Mode (Soll-Empfehlung): Map targetArchitecture cleanly to the 4 Canvas Border Colors
  //    Blue = Only Human, Green = RPA / BPMS, Violet = Autonomous Agent, Gold/Amber = Hybrid HITL
  const ta = rec.targetArchitecture;
  if (ta === 'only_human') {
    return {
      mode: 'human_only',
      borderKind: 'actor_human',
      shortLabel: '👤 Only Human',
      detailLabel: 'Manuell (Only Human) — kein KI-/Automatisierungseinsatz',
      description: 'Dieser Schritt bleibt bewusst vollständig in menschlicher Hand (blauer Rahmen).',
      color: '#2563eb',
    };
  }
  if (ta === 'bpms_classic' || ta === 'rpa') {
    const isBpms = ta === 'bpms_classic';
    return {
      mode: 'ai_autonomous',
      borderKind: 'actor_software',
      shortLabel: isBpms ? '⚙️ BPMS (Klassisch)' : '🤖 RPA (Skript)',
      detailLabel: isBpms
        ? 'Klassisches BPMS / Workflow-Engine (Deterministisch, ohne KI)'
        : 'RPA — Robotic Process Automation (Regel-/UI-basiert, ohne KI)',
      description: isBpms
        ? 'Deterministische Workflow-/API-Orchestrierung statt KI-Overkill (grüner Rahmen).'
        : 'Regelbasierte Software-Automatisierung für strukturierte Routineaufgaben (grüner Rahmen).',
      color: '#059669',
    };
  }
  if (ta === 'hitl_agent_assisted_human' || ta === 'hitl_human_assisted_agent') {
    const isHumanLed = ta === 'hitl_agent_assisted_human';
    return {
      mode: 'hybrid_hitl',
      borderKind: 'actor_hybrid',
      shortLabel: isHumanLed ? '🤝 Human-Driven (A5)' : `🤝 Agent-Assisted (${rec.humanAgencyLevel})`,
      detailLabel: isHumanLed
        ? 'Human-in-the-Loop: Human-Driven (A5) — durchgehende menschliche Führung mit KI-Assistenz'
        : `Human-in-the-Loop: Agent-Assisted (${rec.humanAgencyLevel}) — KI arbeitet vor, substanzielle menschliche Prüfung/Freigabe`,
      description: isHumanLed
        ? 'Menschliches Ermessen / Empathie steht im Vordergrund; die KI liefert nur Hintergrundinfos oder Entwürfe (gold-orangener Rahmen).'
        : 'Der KI-Agent erstellt strukturierte Ergebnisse/Vorschläge, ein Mensch prüft und erteilt die verbindliche Freigabe (gold-orangener Rahmen).',
      color: '#d97706',
    };
  }

  // single_agent | multi_agent
  const isMulti = ta === 'multi_agent';
  return {
    mode: 'ai_autonomous',
    borderKind: 'actor_ai',
    shortLabel: isMulti ? `🤖 Multi-Agent (${rec.humanAgencyLevel})` : `🤖 Single-Agent (${rec.humanAgencyLevel})`,
    detailLabel: isMulti
      ? `Autonomes Multi-Agent-System (${rec.humanAgencyLevel})`
      : `Autonomer Single AI-Agent (${rec.humanAgencyLevel})`,
    description: isMulti
      ? 'Mehrere spezialisierte KI-Agenten zerlegen und bearbeiten den komplexen Schritt koordiniert (violett-leuchtender Rahmen).'
      : 'Ein autonomer KI-Agent führt diesen Schritt eigenständig mit Schema-Validierung & Audit-Log aus (violett-leuchtender Rahmen).',
    color: '#7c3aed',
  };
}

// ─── 2-Stufen-Kriterienmodell (K1–K11) & Ziel-Architekturen ─────────────────

export type CriterionKey =
  | 'K1'
  | 'K2'
  | 'K3'
  | 'K4'
  | 'K5'
  | 'K6'
  | 'K7'
  | 'K8'
  | 'K9'
  | 'K10'
  | 'K11';

export type TargetArchitecture =
  | 'bpms_classic'
  | 'rpa'
  | 'only_human'
  | 'single_agent'
  | 'multi_agent'
  | 'hitl_human_assisted_agent'
  | 'hitl_agent_assisted_human';

export const TARGET_ARCHITECTURE_LABELS: Record<TargetArchitecture, string> = {
  bpms_classic: 'Klassisches BPMS / Workflow-Engine',
  rpa: 'RPA (Robotic Process Automation)',
  only_human: 'Only Human (Manuell)',
  single_agent: 'Single AI-Agent (Autonom)',
  multi_agent: 'Multi-Agent-System (Zerlegt)',
  hitl_human_assisted_agent: 'Human-in-the-Loop: Agent-Assisted (A4)',
  hitl_agent_assisted_human: 'Human-in-the-Loop: Human-Driven (A5)',
};

export const TARGET_ARCHITECTURE_SHORT_LABELS: Record<TargetArchitecture, string> = {
  bpms_classic: 'BPMS (Klassisch)',
  rpa: 'RPA',
  only_human: 'Only Human',
  single_agent: 'Single Agent',
  multi_agent: 'Multi-Agent',
  hitl_human_assisted_agent: 'Human-in-the-Loop (Agent-Assisted)',
  hitl_agent_assisted_human: 'Human-in-the-Loop (Human-Driven)',
};

export const TARGET_ARCHITECTURE_COLORS: Record<TargetArchitecture, string> = {
  bpms_classic: '#059669',
  rpa: '#10b981',
  only_human: '#2563eb',
  single_agent: '#7c3aed',
  multi_agent: '#9333ea',
  hitl_human_assisted_agent: '#d97706',
  hitl_agent_assisted_human: '#f59e0b',
};

export type HumanAgencyLevel = 'A1' | 'A2' | 'A3' | 'A4' | 'A5' | 'HUMAN_ONLY' | 'N/A';

/** Human Agency Scale (Shao et al., 2025; Zou et al., ACL 2026 Table 3). */
export const HUMAN_AGENCY_LABELS: Record<HumanAgencyLevel, string> = {
  A1: 'A1 — Full Automation (Vollautonomie ohne menschliche Beteiligung)',
  A2: 'A2 — Minimal Human Input (Stichproben / Ausnahmebehandlung)',
  A3: 'A3 — Equal Partnership (enge iterative Mensch-Agent-Zusammenarbeit)',
  A4: 'A4 — Agent-Assisted (substanzielle menschliche Prüfung / Freigabe)',
  A5: 'A5 — Human-Driven (durchgehende menschliche Führung)',
  HUMAN_ONLY: 'HUMAN_ONLY — Rein menschliche Durchführung',
  'N/A': 'N/A — Deterministische Nicht-KI-Automatisierung',
};

export type OrchestrationPattern =
  | 'none'
  | 'sequential'
  | 'parallel'
  | 'routing_triage'
  | 'managerial_hierarchical'
  | 'verification_debate';

export const ORCHESTRATION_PATTERN_LABELS: Record<OrchestrationPattern, string> = {
  none: 'Kein Multi-Agent-Muster',
  sequential: 'Sequential Pipeline',
  parallel: 'Parallel Split / Fan-Out',
  routing_triage: 'Routing / Triage (XOR)',
  managerial_hierarchical: 'Managerial / Hierarchical (Merge)',
  verification_debate: 'Verification / Debate (Cycle)',
};

export type AddonId =
  | 'rag'
  | 'cruda_archive'
  | 'cp5_controls'
  | 'on_premise_llm'
  | 'audit_trail_xai';

export interface ArchitectureAddon {
  id: AddonId;
  label: string;
  reason: string;
}

export type GateRuleId = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7';

export interface TriggeredGate {
  ruleId: GateRuleId;
  name: string;
  severity: 'hard_constraint' | 'warning';
  blockedArchitectures: TargetArchitecture[];
  forcedAddons?: AddonId[];
  reason: string;
  reference?: string;
}

export interface ArchitectureScoreEntry {
  architecture: TargetArchitecture;
  /** Weighted Sum Score (0–100) */
  score: number;
  blocked: boolean;
  blockedBy: GateRuleId[];
  /** Per-criterion contribution w_{i,a} * x_i(k) */
  breakdown: Partial<Record<CriterionKey, number>>;
}

export interface ExecutionStrategy {
  modelTier: 'fast_low_latency' | 'cost_optimized_batch';
  hitlSyncMode: 'synchronous' | 'asynchronous' | 'none';
  lambdaNote: string;
}

export interface AgentRecommendation {
  // Legacy / Blueprint-kompatibler Archetyp
  agentArchetype: AgentArchetype;
  automationFitScore: number; // 0-100
  securityGuardrails: string[];
  reasoning: string;

  // Neues 2-Stufen-Kriterienmodell (K1–K11, R1–R7, Dim A–D)
  targetArchitecture: TargetArchitecture;
  humanAgencyLevel: HumanAgencyLevel;
  orchestrationPattern: OrchestrationPattern;
  addons: ArchitectureAddon[];
  triggeredGates: TriggeredGate[];
  architectureScores: ArchitectureScoreEntry[];
  executionStrategy: ExecutionStrategy;
  bottleneckRelocationWarning?: string;
  graphMetrics?: GraphNodeMetrics;
}

// ─── Multi-Agent Topology ────────────────────────────────────────────────────

export type TopologyPattern =
  | 'standalone_copilot'
  | 'sequential_pipeline'
  | 'hierarchical_supervisor';

export const TOPOLOGY_LABELS: Record<TopologyPattern, string> = {
  standalone_copilot: 'Einzelner KI-Assistent (Standalone Agent)',
  sequential_pipeline: 'Schrittweise Agenten-Kette (Sequentielle Pipeline)',
  hierarchical_supervisor: 'Zentrale Steuerung mit spezialisierten KI-Agenten (Supervisor)',
};

export interface TopologyRecommendation {
  pattern: TopologyPattern;
  description: string;
  agentCount: number;
}

// ─── Evaluation-Mode Overlays (generated by the engine, drawn on the BPMN canvas) ─

export interface OrchestratorOverlay {
  id: string;
  label: string;
  /** Analysed step ids delegated to by the supervisor, in process order. */
  workerAgentIds: string[];
  topologyPattern: TopologyPattern;
}

export interface HitlGateOverlay {
  id: string;
  label: string;
  /** The process connection on which the gate is injected. */
  edgeId: string;
  sourceId: string;
  targetSinkId: string;
  reason: string;
}

// ─── System Evaluation Result ────────────────────────────────────────────────

export interface SystemEvaluationResult {
  /** Keyed by step id (plain object → JSON-serialisable). */
  nodeRecommendations: Record<string, AgentRecommendation>;
  topologyRecommendation: TopologyRecommendation;
  orchestrator: OrchestratorOverlay | null;
  hitlGates: HitlGateOverlay[];
  /** Aggregierte Zusammenfassungen für das Executive-Panel (2-Stufen-Modell) */
  triggeredGatesSummary: Array<{
    nodeId: string;
    nodeLabel: string;
    gate: TriggeredGate;
  }>;
  latencyCostSummary: {
    realtimeCount: number;
    batchCount: number;
    syncHitlCount: number;
    asyncHitlCount: number;
    dominantStrategy: string;
  };
}

// ─── Node Categories ─────────────────────────────────────────────────────────

export const CATEGORY_LABELS: Record<NodeCategory, string> = {
  trigger: 'Ereignis / Trigger',
  manual_task: 'Aufgabe',
  logic_gate: 'Gateway',
  system_sink: 'System / Automatik',
};

export const CATEGORY_COLORS: Record<NodeCategory, string> = {
  trigger: '#8b5cf6',
  manual_task: '#3b82f6',
  logic_gate: '#f59e0b',
  system_sink: '#10b981',
};
