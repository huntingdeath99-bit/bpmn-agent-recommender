import type {
  AddonId,
  AgentArchetype,
  AgentRecommendation,
  ArchitectureAddon,
  ArchitectureScoreEntry,
  BPMFlowNode,
  CriterionKey,
  ExecutionStrategy,
  GateRuleId,
  GraphNodeMetrics,
  HitlGateOverlay,
  HumanAgencyLevel,
  OrchestrationPattern,
  OrchestratorOverlay,
  ProcessEdge,
  SystemEvaluationResult,
  TargetArchitecture,
  TopologyPattern,
  TopologyRecommendation,
  TriggeredGate,
} from '@/types/bpm';
import {
  HUMAN_AGENCY_LABELS,
} from '@/types/bpm';
import { computeGraphMetrics } from '@/lib/bpmnAdapter';

type Recs = Record<string, AgentRecommendation>;

// ═══════════════════════════════════════════════════════════════════════════════
// WISSENSCHAFTLICHE 2-STUFEN-KRITERIENLOGIK (K1–K11, R1–R7, DIMENSIONEN A–D)
// ═══════════════════════════════════════════════════════════════════════════════

export const ALL_TARGET_ARCHITECTURES: TargetArchitecture[] = [
  'bpms_classic',
  'rpa',
  'only_human',
  'single_agent',
  'multi_agent',
  'hitl_human_assisted_agent',
  'hitl_agent_assisted_human',
];

/**
 * Basis-Intercept b_a (Score-Offset bei x = 0) je Ziel-Architektur.
 * Score(k, a) = clamp(0, 100, b_a + Σ_{i=K1..K11} w_{i,a} · x_i(k))
 */
export const ARCHITECTURE_BASELINES: Record<TargetArchitecture, number> = {
  bpms_classic: 55,
  rpa: 50,
  only_human: 52,
  single_agent: 25,
  multi_agent: 12,
  hitl_human_assisted_agent: 10,
  hitl_agent_assisted_human: 12,
};

/**
 * Gewichtsmatrix W = (w_{i,a}) für das Weighted Sum Model (Stufe 2, Dimension A).
 * Kriterien x_i(k) sind linear (bzw. K11 logarithmisch) auf [0, 1] normiert.
 *
 * K1  = Variabilität / Nicht-Determinismus (1→0.0, 5→1.0)
 * K2  = Daten-Unstrukturiertheit (structured→0.0, semi→0.5, unstructured→1.0)
 * K3  = Wissensintensität / Richtlinienabgleich (1→0.0, 5→1.0)
 * K4  = Aufgabenkomplexität (1→0.0, 5→1.0)
 * K5  = Engpass-Status (Bottleneck→1.0, normal→0.5, vor manuellem Engpass→0.15)
 * K6  = BPMN-Topologie-Komplexität (Zyklus/AND/XOR/Merge ∈ [0, 1])
 * K7  = Fehlerkritikalität / High-Stakes (high→0.0, medium→0.5, critical→1.0)
 * K8  = Datensouveränität / PII (public→0.0, internal→0.5, PII→1.0)
 * K9  = Empathie / menschliches Ermessen (1→0.0, 5→1.0)
 * K10 = Echtzeit-SLA (realtime→1.0, batch→0.0)
 * K11 = Fallvolumen (log10(freq)/log10(200) ∈ [0, 1])
 */
export const ARCHITECTURE_WEIGHT_MATRIX: Record<TargetArchitecture, Record<CriterionKey, number>> = {
  bpms_classic: {
    K1: -30,
    K2: -25,
    K3: -10,
    K4: -5,
    K5: 15,
    K6: 10,
    K7: 10,
    K8: 5,
    K9: -20,
    K10: 5,
    K11: 30,
  },
  rpa: {
    K1: -25,
    K2: -20,
    K3: -10,
    K4: -15,
    K5: 10,
    K6: -10,
    K7: -5,
    K8: 0,
    K9: -20,
    K10: -5,
    K11: 15,
  },
  only_human: {
    K1: 5,
    K2: 0,
    K3: 0,
    K4: 5,
    K5: -18,
    K6: -5,
    K7: 10,
    K8: 5,
    K9: 32,
    K10: 0,
    K11: -36,
  },
  single_agent: {
    K1: 22,
    K2: 24,
    K3: 12,
    K4: -10,
    K5: 18,
    K6: -10,
    K7: -14,
    K8: 0,
    K9: -25,
    K10: 8,
    K11: 22,
  },
  multi_agent: {
    K1: 20,
    K2: 18,
    K3: 22,
    K4: 30,
    K5: 16,
    K6: 22,
    K7: -14,
    K8: 0,
    K9: -25,
    K10: -4,
    K11: 18,
  },
  hitl_human_assisted_agent: {
    K1: 18,
    K2: 18,
    K3: 18,
    K4: 18,
    K5: 14,
    K6: 10,
    K7: 22,
    K8: 6,
    K9: -5,
    K10: 0,
    K11: 12,
  },
  hitl_agent_assisted_human: {
    K1: 15,
    K2: 12,
    K3: 22,
    K4: 18,
    K5: 10,
    K6: 6,
    K7: 16,
    K8: 6,
    K9: 34,
    K10: 5,
    K11: 6,
  },
};

const ADDON_DEFINITIONS: Record<AddonId, { label: string; defaultReason: string }> = {
  rag: {
    label: 'RAG (Retrieval-Augmented Generation)',
    defaultReason: 'Hohes benötigtes Vorwissen (K3 ≥ 4): dynamischer Abgleich mit Richtlinien & Fachdokumenten inkl. Quellenpflicht.',
  },
  cruda_archive: {
    label: 'CRUDA-Archivierung',
    defaultReason: 'CRUDA (Create, Read, Update, Delete, Archive): geschäftliche Dokumenten- & Entscheidungsaufbewahrung bei High-Stakes / PII (K7/K8).',
  },
  cp5_controls: {
    label: 'CP5-Kontrollen',
    defaultReason: 'Schema-Constrained Output, Konfidenz-Schwellenwert & deterministischer Fallback bei High-Stakes-Entscheidungsrisiko (K7).',
  },
  on_premise_llm: {
    label: 'On-Premise / Open-Weight-LLM + PII-Schutz',
    defaultReason: 'Regel R6 (Datensouveränität & Security / PII): On-Premise-/Open-Weight-LLM oder PII-Anonymisierung + Prompt-Injection-Schutz & RBAC.',
  },
  audit_trail_xai: {
    label: 'Audit-Trail & Explainable AI (XAI)',
    defaultReason: 'Regel R4 (High-Stakes & Accountability): nachvollziehbare Begründungsketten und lückenloses Entscheidungs-Logging.',
  },
};

// ─── Helper: Neighbor lookup & Criteria Normalization (K1–K11) ───────────────

function getIncomingNodes(nodeId: string, nodes: BPMFlowNode[], edges: ProcessEdge[]): BPMFlowNode[] {
  const incomingIds = edges.filter((e) => e.target === nodeId).map((e) => e.source);
  return nodes.filter((n) => incomingIds.includes(n.id));
}

export function normalizeCriteria(
  node: BPMFlowNode,
  metrics: GraphNodeMetrics
): Record<CriterionKey, number> {
  const a = node.data.attributes;

  const xK1 = (a.determinismLevel - 1) / 4;
  const xK2 = a.dataStructure === 'unstructured' ? 1.0 : a.dataStructure === 'semi_structured' ? 0.5 : 0.0;
  const xK3 = (a.knowledgeIntensity - 1) / 4;
  const xK4 = (a.taskComplexity - 1) / 4;
  const xK5 = metrics.isBottleneck ? 1.0 : metrics.precedesManualBottleneck ? 0.15 : 0.5;
  const xK6 = Math.min(
    1,
    (metrics.isInCycle ? 0.4 : 0) +
      (metrics.hasParallelGateway ? 0.35 : 0) +
      (metrics.hasXorGateway ? 0.25 : 0) +
      (metrics.isMergeNode ? 0.25 : 0)
  );
  const xK7 =
    a.errorTolerance === 'critical_zero_tolerance' ? 1.0 : a.errorTolerance === 'medium' ? 0.5 : 0.0;
  const xK8 =
    a.dataSensitivity === 'strictly_confidential_pii' ? 1.0 : a.dataSensitivity === 'internal' ? 0.5 : 0.0;
  const xK9 = (a.empathyRequirement - 1) / 4;
  const xK10 = a.slaMode === 'realtime' ? 1.0 : 0.0;
  const xK11 = Math.min(1, Math.log10(Math.max(1, a.frequencyPerDay)) / Math.log10(200));

  return {
    K1: xK1,
    K2: xK2,
    K3: xK3,
    K4: xK4,
    K5: xK5,
    K6: xK6,
    K7: xK7,
    K8: xK8,
    K9: xK9,
    K10: xK10,
    K11: xK11,
  };
}

// ─── STUFE 1: Block 1 — Gatekeeper & Hard Constraints (R1–R7) ────────────────

interface GateEvaluationResult {
  triggeredGates: TriggeredGate[];
  blockedByMap: Map<TargetArchitecture, GateRuleId[]>;
  forcedAddons: Map<AddonId, string>;
  bottleneckRelocationWarning?: string;
}

function runGatekeeper(node: BPMFlowNode, metrics: GraphNodeMetrics): GateEvaluationResult {
  const a = node.data.attributes;
  const triggeredGates: TriggeredGate[] = [];
  const blockedByMap = new Map<TargetArchitecture, GateRuleId[]>();
  const forcedAddons = new Map<AddonId, string>();
  let bottleneckRelocationWarning: string | undefined;

  const addBlocks = (ruleId: GateRuleId, archs: TargetArchitecture[]) => {
    for (const arch of archs) {
      const existing = blockedByMap.get(arch) ?? [];
      if (!existing.includes(ruleId)) {
        blockedByMap.set(arch, [...existing, ruleId]);
      }
    }
  };

  // ── R1 (Anti-Overkill / Determinismus-Gate) + R7 Volumen-Verzweigung ──
  if (a.determinismLevel <= 2 && a.dataStructure === 'structured') {
    const aiArchs: TargetArchitecture[] = [
      'single_agent',
      'multi_agent',
      'hitl_human_assisted_agent',
      'hitl_agent_assisted_human',
    ];

    let extraBlocked: TargetArchitecture[] = [];
    let branchReason: string;
    let reference = 'van der Aalst et al., 2018';

    if (a.frequencyPerDay >= 100) {
      extraBlocked = ['rpa', 'only_human'];
      branchReason =
        `Hohes, stabiles Fallvolumen (K11 = ${a.frequencyPerDay}×/Tag ≥ 100): Klassisches BPMS / Workflow-Engine ` +
        'statt fragilem UI-RPA empfohlen (Anti-Overkill).';
    } else if (a.frequencyPerDay < 5) {
      extraBlocked = ['bpms_classic', 'rpa'];
      branchReason =
        `Sehr geringes Long-Tail-Volumen (K11 = ${a.frequencyPerDay}×/Tag < 5): Automatisierung wirtschaftlich nicht ` +
        'rentabel → Only Human.';
      reference = 'van der Aalst et al., 2018 (Long Tail)';
    } else {
      extraBlocked = ['bpms_classic', 'only_human'];
      branchReason =
        `Mittleres Fallvolumen (K11 = ${a.frequencyPerDay}×/Tag, zwischen 5 und 99): Regelbasierte RPA-Automatisierung ` +
        'ohne KI-Overkill empfohlen.';
    }

    const blocked = [...aiArchs, ...extraBlocked];
    addBlocks('R1', blocked);
    triggeredGates.push({
      ruleId: 'R1',
      name: 'Anti-Overkill / Determinismus-Gate',
      severity: 'hard_constraint',
      blockedArchitectures: blocked,
      reason: `K1 = ${a.determinismLevel} (≤ 2) & strukturierte Daten (K2): KI-Agenten gesperrt. ${branchReason}`,
      reference,
    });
  }

  // ── R2 (Bottleneck-Relocation-Gate) ──
  if (!metrics.isBottleneck && metrics.precedesManualBottleneck) {
    bottleneckRelocationWarning =
      'Bottleneck Relocation (Jalali, 2026): Dieser Nicht-Engpass liegt unmittelbar vor einem manuellen Engpass. ' +
      'Eine isolierte Automatisierung hier würde Warteschlangen lediglich vor den nachgelagerten Engpass verschieben — Priorität herabgestuft.';
    triggeredGates.push({
      ruleId: 'R2',
      name: 'Bottleneck-Relocation-Gate',
      severity: 'warning',
      blockedArchitectures: [],
      reason: bottleneckRelocationWarning,
      reference: 'Jalali, 2026',
    });
  }

  // ── R3 (Empathie-Gate) ──
  if (a.empathyRequirement >= 4) {
    const blocked: TargetArchitecture[] = [
      'single_agent',
      'multi_agent',
      'hitl_human_assisted_agent',
      'bpms_classic',
      'rpa',
    ];
    addBlocks('R3', blocked);
    triggeredGates.push({
      ruleId: 'R3',
      name: 'Empathie- & Ermessens-Gate',
      severity: 'hard_constraint',
      blockedArchitectures: blocked,
      reason:
        `Hohe menschliche Notwendigkeit (Empathie / Ermessen, K9 = ${a.empathyRequirement} ≥ 4): Voll- und teilautonome Systeme (A1–A4) gesperrt. ` +
        'Erzwingt Human-Driven (A5) oder Only Human.',
    });
  }

  // ── R4 (High-Stakes- & Accountability-Gate) ──
  if (a.errorTolerance === 'critical_zero_tolerance') {
    const blocked: TargetArchitecture[] = ['single_agent', 'multi_agent'];
    addBlocks('R4', blocked);
    forcedAddons.set('audit_trail_xai', ADDON_DEFINITIONS.audit_trail_xai.defaultReason);
    forcedAddons.set('cp5_controls', ADDON_DEFINITIONS.cp5_controls.defaultReason);
    triggeredGates.push({
      ruleId: 'R4',
      name: 'High-Stakes- & Accountability-Gate',
      severity: 'hard_constraint',
      blockedArchitectures: blocked,
      forcedAddons: ['audit_trail_xai', 'cp5_controls'],
      reason:
        'High-Stakes-Entscheidungsrisiko (K7 = Haftung / Compliance): Autonome KI-Ausführung (A1/A2) gesperrt. ' +
        'Erzwingt mindestens Agent-Assisted Human-in-the-Loop (A4) sowie Audit-Trail (XAI) & CP5-Kontrollen.',
    });
  }

  // ── R5 (Komplexitäts-Gate) ──
  if (a.taskComplexity >= 4) {
    const blocked: TargetArchitecture[] = ['single_agent', 'rpa'];
    addBlocks('R5', blocked);
    triggeredGates.push({
      ruleId: 'R5',
      name: 'Komplexitäts-Gate',
      severity: 'hard_constraint',
      blockedArchitectures: blocked,
      reason:
        `Hohe Aufgabenkomplexität (K4 = ${a.taskComplexity} ≥ 4): Monolithischer Single-Agent & RPA gesperrt ` +
        '(Erfolgsrate bricht bei Komplexität 4–5 ein). Erzwingt Zerlegung (Multi-Agent) oder Human-in-the-Loop.',
    });
  }

  // ── R6 (Datensouveränitäts-Gate) ──
  if (a.dataSensitivity === 'strictly_confidential_pii') {
    forcedAddons.set('on_premise_llm', ADDON_DEFINITIONS.on_premise_llm.defaultReason);
    triggeredGates.push({
      ruleId: 'R6',
      name: 'Datensouveränitäts-Gate (PII)',
      severity: 'hard_constraint',
      blockedArchitectures: [],
      forcedAddons: ['on_premise_llm'],
      reason:
        'Personenbezogene / regulierte Daten (K8 = PII): Erzwingt On-Premise-/Open-Weight-LLM oder ' +
        'vorgeschaltete PII-Anonymisierung inkl. Prompt-Injection-Schutz & RBAC.',
    });
  }

  // ── R7 (Volumen- & Long-Tail-Gate) ──
  if (a.frequencyPerDay <= 2) {
    triggeredGates.push({
      ruleId: 'R7',
      name: 'Volumen- & Long-Tail-Gate',
      severity: 'warning',
      blockedArchitectures: [],
      reason:
        `Extrem niedriges Fallvolumen (K11 = ${a.frequencyPerDay}×/Tag ≤ 2): Long-Tail-Prozess — ` +
        'Wirtschaftlichkeit einer Automatisierung kritisch prüfen (Only Human als Referenz).',
      reference: 'van der Aalst et al., 2018',
    });
  }

  // Safety guarantee: if contradictory hard constraints (e.g. R1 + R3) block every architecture,
  // release `only_human` as the universal safe fallback.
  const anyUnblocked = ALL_TARGET_ARCHITECTURES.some((arch) => (blockedByMap.get(arch)?.length ?? 0) === 0);
  if (!anyUnblocked) {
    blockedByMap.delete('only_human');
  }

  return {
    triggeredGates,
    blockedByMap,
    forcedAddons,
    bottleneckRelocationWarning,
  };
}

// ─── STUFE 2: Block 2 — 4-Dimensionales Matching & Scoring ───────────────────

function selectOrchestrationPattern(
  targetArchitecture: TargetArchitecture,
  metrics: GraphNodeMetrics
): OrchestrationPattern {
  if (targetArchitecture !== 'multi_agent') {
    return 'none';
  }
  if (metrics.isInCycle) return 'verification_debate';
  if (metrics.hasParallelGateway) return 'parallel';
  if (metrics.hasXorGateway) return 'routing_triage';
  if (metrics.isMergeNode) return 'managerial_hierarchical';
  return 'sequential';
}

function determineHumanAgencyLevel(
  targetArchitecture: TargetArchitecture,
  errorTolerance: BPMFlowNode['data']['attributes']['errorTolerance']
): HumanAgencyLevel {
  switch (targetArchitecture) {
    case 'single_agent':
      return 'A1';
    case 'multi_agent':
      return 'A2';
    case 'hitl_human_assisted_agent':
      return errorTolerance === 'critical_zero_tolerance' ? 'A4' : 'A3';
    case 'hitl_agent_assisted_human':
      return 'A5';
    case 'only_human':
      return 'HUMAN_ONLY';
    case 'bpms_classic':
    case 'rpa':
      return 'N/A';
  }
}

function mapToLegacyArchetype(
  targetArchitecture: TargetArchitecture,
  node: BPMFlowNode,
  incomingNodes: BPMFlowNode[]
): AgentArchetype {
  const { category, attributes } = node.data;
  const followsTrigger = incomingNodes.some((n) => n.data.category === 'trigger');

  switch (targetArchitecture) {
    case 'only_human':
      return 'none';
    case 'rpa':
      return 'rpa_ui_bridge';
    case 'bpms_classic':
      return 'autonomous_action_agent';
    case 'hitl_human_assisted_agent':
    case 'hitl_agent_assisted_human':
      return 'decision_copilot_hitl';
    case 'multi_agent':
      if (attributes.knowledgeIntensity >= 4) {
        return 'knowledge_rag_agent';
      }
      return 'supervisor_orchestrator';
    case 'single_agent':
      if (category === 'trigger') return 'intake_classifier';
      if (attributes.knowledgeIntensity >= 4) {
        return 'knowledge_rag_agent';
      }
      if (
        (attributes.dataStructure === 'unstructured' || attributes.dataStructure === 'semi_structured') &&
        followsTrigger
      ) {
        return 'extractor_transformer';
      }
      return 'autonomous_action_agent';
  }
}

function buildExecutionStrategy(
  targetArchitecture: TargetArchitecture,
  slaMode: BPMFlowNode['data']['attributes']['slaMode']
): ExecutionStrategy {
  const isHitl =
    targetArchitecture === 'hitl_human_assisted_agent' ||
    targetArchitecture === 'hitl_agent_assisted_human';

  if (slaMode === 'realtime') {
    return {
      modelTier: 'fast_low_latency',
      hitlSyncMode: isHitl ? 'synchronous' : 'none',
      lambdaNote:
        'Sofortige Antwort erforderlich (Echtzeit): Priorisiert hohe Geschwindigkeit über schnelle KI-Modelle' +
        (isHitl ? ' und eine direkte menschliche Freigabe.' : '.'),
    };
  }
  return {
    modelTier: 'cost_optimized_batch',
    hitlSyncMode: isHitl ? 'asynchronous' : 'none',
    lambdaNote:
      'Keine sofortige Antwort nötig (Batch): Die Verarbeitung gesammelt im Hintergrund spart Rechen- und Betriebskosten' +
      (isHitl ? ', und zeitversetzte Freigaben vermeiden unnötige Unterbrechungen im Arbeitsalltag.' : '.'),
  };
}

function evaluateNode(
  node: BPMFlowNode,
  nodes: BPMFlowNode[],
  edges: ProcessEdge[],
  metrics: GraphNodeMetrics
): AgentRecommendation {
  const a = node.data.attributes;
  const incomingNodes = getIncomingNodes(node.id, nodes, edges);

  // ── STUFE 1: Hard Constraints & Gatekeeper (R1–R7) ──
  const gateResult = runGatekeeper(node, metrics);

  // ── STUFE 2, DIMENSION A: Weighted Sum Model (Score(k, a) = b_a + Σ w_{i,a} * x_i(k)) ──
  const x = normalizeCriteria(node, metrics);
  const architectureScores: ArchitectureScoreEntry[] = ALL_TARGET_ARCHITECTURES.map((arch) => {
    const weights = ARCHITECTURE_WEIGHT_MATRIX[arch];
    const breakdown: Partial<Record<CriterionKey, number>> = {};
    let total = ARCHITECTURE_BASELINES[arch];

    (Object.keys(weights) as CriterionKey[]).forEach((k) => {
      const contrib = Number((weights[k] * x[k]).toFixed(1));
      breakdown[k] = contrib;
      total += contrib;
    });

    const blockedBy = gateResult.blockedByMap.get(arch) ?? [];
    return {
      architecture: arch,
      score: Math.max(0, Math.min(100, Math.round(total))),
      blocked: blockedBy.length > 0,
      blockedBy,
      breakdown,
    };
  }).sort((lhs, rhs) => {
    // Unblocked architectures rank above blocked ones; ties break by WSM score
    if (lhs.blocked !== rhs.blocked) return lhs.blocked ? 1 : -1;
    return rhs.score - lhs.score;
  });

  const winner = architectureScores.find((s) => !s.blocked) ?? architectureScores[0];
  const targetArchitecture = winner.architecture;

  // ── STUFE 2, DIMENSION B: Orchestration Pattern (via K6) ──
  const orchestrationPattern = selectOrchestrationPattern(targetArchitecture, metrics);
  const humanAgencyLevel = determineHumanAgencyLevel(targetArchitecture, a.errorTolerance);

  // ── STUFE 2, DIMENSION C: Add-ons (RAG, CRUDA, CP5, On-Premise, XAI) ──
  const addonMap = new Map<AddonId, string>();
  const usesAi =
    targetArchitecture === 'single_agent' ||
    targetArchitecture === 'multi_agent' ||
    targetArchitecture === 'hitl_human_assisted_agent' ||
    targetArchitecture === 'hitl_agent_assisted_human';

  // Forced add-ons from R4 / R6 (LLM-specific add-ons like CP5 & On-Premise-LLM only when AI/HITL is used)
  gateResult.forcedAddons.forEach((reason, id) => {
    if (usesAi || id === 'audit_trail_xai') {
      addonMap.set(id, reason);
    }
  });

  if (a.knowledgeIntensity >= 4 && usesAi) {
    addonMap.set('rag', ADDON_DEFINITIONS.rag.defaultReason);
  }
  if (
    (a.errorTolerance === 'critical_zero_tolerance' || a.dataSensitivity === 'strictly_confidential_pii') &&
    targetArchitecture !== 'only_human'
  ) {
    addonMap.set('cruda_archive', ADDON_DEFINITIONS.cruda_archive.defaultReason);
    if (usesAi) {
      addonMap.set('cp5_controls', ADDON_DEFINITIONS.cp5_controls.defaultReason);
    }
  }

  const addons: ArchitectureAddon[] = Array.from(addonMap.entries()).map(([id, reason]) => ({
    id,
    label: ADDON_DEFINITIONS[id].label,
    reason,
  }));

  // ── STUFE 2, DIMENSION D: Latenz-Kosten-Trade-off ──
  const executionStrategy = buildExecutionStrategy(targetArchitecture, a.slaMode);

  // ── Fit-Score, Guardrails, Legacy Archetype & Reasoning ──
  let fitScore = targetArchitecture === 'only_human' ? 0 : winner.score;
  if (gateResult.bottleneckRelocationWarning && fitScore > 0) {
    fitScore = Math.max(10, fitScore - 15);
  }

  const guardrails: string[] = [];
  if (a.errorTolerance === 'critical_zero_tolerance') {
    guardrails.push(
      usesAi
        ? 'Zwingendes Human-in-the-Loop Freigabe-Gateway wegen High-Stakes-Entscheidungsrisiko (K7 / R4)'
        : 'Deterministische Validierung & Freigabe-Prüfung wegen High-Stakes-Risiko (K7)'
    );
  }
  if (a.dataSensitivity === 'strictly_confidential_pii') {
    guardrails.push(
      usesAi
        ? 'PII-Anonymisierung / On-Premise- oder Open-Weight-LLM erforderlich (R6)'
        : 'Datenschutzkonforme Verarbeitung (PII / RBAC & Zugriffsprotokollierung) erforderlich (K8 / R6)'
    );
  }
  if (addonMap.has('rag')) {
    guardrails.push('Quellenangaben-Enforcement (Source Citation) bei allen RAG-Antworten (K3)');
  }
  if (addonMap.has('cp5_controls')) {
    guardrails.push('CP5-Kontrollen: Schema-Constrained Output, Konfidenz-Schwellenwert & Fallback');
  }
  const followsTrigger = incomingNodes.some((n) => n.data.category === 'trigger');
  if ((node.data.category === 'trigger' || followsTrigger) && usesAi && a.dataStructure !== 'structured') {
    guardrails.push('Prompt-Injection-Schutz: Externe Inhalte strikt als Daten (nicht als Instruktion) verarbeiten');
  }
  if (a.dataSensitivity !== 'public' && targetArchitecture !== 'only_human') {
    guardrails.push('Lückenloses Audit-Logging aller Ausführungen erforderlich');
  }

  const agentArchetype = mapToLegacyArchetype(targetArchitecture, node, incomingNodes);

  // Plain-language German explanation tailored to business users without technical jargon
  const archSummaryMap: Record<TargetArchitecture, string> = {
    bpms_classic: `Dieser Schritt folgt festen Regeln auf strukturierten Daten bei hohem Fallvolumen (${a.frequencyPerDay}×/Tag) – eine klassische Workflow-Software (BPMS) erledigt ihn zuverlässiger und günstiger als KI.`,
    rpa: `Dieser Schritt läuft nach klaren Regeln auf strukturierten Daten (${a.frequencyPerDay}×/Tag) – ein klassischer Software-Bot (RPA) reicht hier völlig aus, KI wäre überdimensioniert.`,
    only_human: `Dieser Schritt sollte bewusst komplett bei Mitarbeitenden bleiben (z. B. wegen hoher menschlicher Notwendigkeit oder geringem Fallvolumen von ${a.frequencyPerDay}×/Tag).`,
    single_agent:
      'Ein einzelner KI-Agent passt hier gut, weil der Schritt flexibel auf variierende oder unstrukturierte Eingaben reagieren muss, aber überschaubar genug bleibt.',
    multi_agent:
      'Hier empfiehlt sich die Aufteilung auf mehrere spezialisierte KI-Agenten, da die Aufgabe zu komplex für einen einzelnen Agenten ist.',
    hitl_human_assisted_agent:
      'Ein KI-Agent kann diesen Schritt sinnvoll vorbereiten – wegen des Risikos bzw. der Verantwortung prüft und bestätigt am Ende jedoch ein Mensch (Human-in-the-Loop).',
    hitl_agent_assisted_human:
      'Hier steht menschliches Ermessen bzw. direkter Kontakt im Vordergrund – die KI unterstützt lediglich im Hintergrund mit Entwürfen und Informationen.',
  };

  const drivers: string[] = [];
  if (a.dataStructure === 'unstructured') drivers.push('unstrukturierte Daten');
  else if (a.dataStructure === 'semi_structured') drivers.push('teilstrukturierte Daten');
  else if (a.determinismLevel <= 2) drivers.push('strukturierte Daten mit festen Regeln');

  if (a.determinismLevel >= 4) drivers.push('ein stark variierender Ablauf');
  if (a.knowledgeIntensity >= 4) drivers.push('hohes benötigtes Vorwissen');
  if (a.taskComplexity >= 4) drivers.push('hohe Aufgabenkomplexität');
  if (a.errorTolerance === 'critical_zero_tolerance') drivers.push('niedrige Risikotoleranz');
  if (a.dataSensitivity === 'strictly_confidential_pii') drivers.push('personenbezogene bzw. regulierte Daten');
  if (a.empathyRequirement >= 4) drivers.push('hohe menschliche Notwendigkeit');
  if (metrics.isBottleneck) drivers.push('dass dieser Schritt ein zeitlicher Engpass im Prozess ist');
  if (a.frequencyPerDay <= 2) drivers.push(`ein sehr geringes Fallvolumen (${a.frequencyPerDay}×/Tag)`);

  const driverSentence =
    drivers.length > 0
      ? ` Ausschlaggebend sind ${
          drivers.length === 1
            ? drivers[0]
            : `${drivers.slice(0, -1).join(', ')} sowie ${drivers[drivers.length - 1]}`
        }.`
      : '';

  const orchSentenceMap: Record<OrchestrationPattern, string> = {
    none: '',
    sequential: ' Die Agenten arbeiten dabei Schritt für Schritt nacheinander.',
    parallel: ' Mehrere Teilaufgaben werden dabei parallel durch spezialisierte Agenten bearbeitet.',
    routing_triage: ' Ein vorgeschalteter Schritt verteilt die Fälle je nach Inhalt an den passenden Spezialisten.',
    managerial_hierarchical: ' Ein koordinierender Agent führt die Ergebnisse aus mehreren Teilsträngen zusammen.',
    verification_debate: ' Ein zweiter Agent prüft und korrigiert die Ergebnisse in einer Kontrollschleife.',
  };

  const reasoning = `${archSummaryMap[targetArchitecture]}${driverSentence}${orchSentenceMap[orchestrationPattern]}`;

  return {
    agentArchetype,
    automationFitScore: fitScore,
    securityGuardrails: [...new Set(guardrails)],
    reasoning,
    targetArchitecture,
    humanAgencyLevel,
    orchestrationPattern,
    addons,
    triggeredGates: gateResult.triggeredGates,
    architectureScores,
    executionStrategy,
    bottleneckRelocationWarning: gateResult.bottleneckRelocationWarning,
    graphMetrics: metrics,
  };
}

// ─── PASS 2: Multi-Agent Topology & Interplay Optimization ───────────────────

function determineTopology(
  recs: Recs,
  nodes: BPMFlowNode[],
  edges: ProcessEdge[]
): {
  topology: TopologyRecommendation;
  orchestrator: OrchestratorOverlay | null;
} {
  const isAiStep = (rec?: AgentRecommendation) =>
    Boolean(
      rec &&
        (rec.targetArchitecture === 'single_agent' ||
          rec.targetArchitecture === 'multi_agent' ||
          rec.targetArchitecture === 'hitl_human_assisted_agent' ||
          rec.targetArchitecture === 'hitl_agent_assisted_human')
    );

  const activeAgentNodes = nodes
    .filter((n) => isAiStep(recs[n.id]))
    .sort((a, b) => a.position.x - b.position.x || a.position.y - b.position.y);
  const activeAgentNodeIds = activeAgentNodes.map((n) => n.id);
  const agentCount = activeAgentNodeIds.length;

  const hasMultiAgentNode = activeAgentNodes.some((n) => recs[n.id]?.targetArchitecture === 'multi_agent');
  const branchingGates = nodes.filter(
    (n) =>
      (n.data.category === 'logic_gate' || n.bpmnType.endsWith('Gateway')) &&
      edges.filter((e) => e.source === n.id).length >= 2
  );
  const hasBranchingGates = branchingGates.length > 0;

  let pattern: TopologyPattern;
  let description: string;

  if (agentCount <= 1 && !hasMultiAgentNode) {
    pattern = 'standalone_copilot';
    description =
      'Für diesen Prozess genügt ein einzelner KI-Assistent. ' +
      'Alle festen Routineschritte bleiben bei klassischer Automatisierung oder Mitarbeitenden – ' +
      'ein aufwendiges Mehr-Agenten-System ist hier nicht nötig.';
  } else if (agentCount < 3 && !hasBranchingGates && !hasMultiAgentNode) {
    pattern = 'sequential_pipeline';
    description =
      'Hier reichen zwei KI-Agenten, die Schritt für Schritt nacheinander arbeiten. ' +
      'Das Ergebnis des ersten Agenten wird geprüft und geordnet an den nächsten weitergegeben – ' +
      'eine zentrale Koordinationsstelle ist nicht nötig.';
  } else {
    pattern = 'hierarchical_supervisor';
    const reasons: string[] = [];
    if (agentCount >= 3) reasons.push(`${agentCount} KI-Schritte`);
    if (hasMultiAgentNode) reasons.push('komplexe Teilaufgaben');
    if (hasBranchingGates) {
      const gateNames = branchingGates.map((g) => `„${g.data.label}“`).join(', ');
      reasons.push(
        branchingGates.length === 1
          ? `die Entscheidung ${gateNames}`
          : `${branchingGates.length} Entscheidungen (${gateNames})`
      );
    }
    const reasonText =
      reasons.length === 0
        ? 'mehrere Prozessschritte'
        : reasons.length === 1
          ? reasons[0]
          : `${reasons.slice(0, -1).join(', ')} und ${reasons[reasons.length - 1]}`;

    description =
      `In diesem Prozess greifen ${reasonText} ineinander. ` +
      'Deshalb empfiehlt sich eine zentrale Koordinationsstelle (Supervisor): Sie verteilt die Arbeit an ' +
      'spezialisierte KI-Agenten, holt bei kritischen Stellen gezielt eine menschliche Freigabe ein und ' +
      'übergibt feste Routineschritte zuverlässig an klassische Software.';
  }

  const orchestrator: OrchestratorOverlay | null =
    agentCount >= 2 || hasMultiAgentNode
      ? {
          id: 'overlay-orchestrator',
          label: pattern === 'hierarchical_supervisor' ? 'Supervisor-Orchestrator' : 'Pipeline-Controller',
          workerAgentIds: activeAgentNodeIds,
          topologyPattern: pattern,
        }
      : null;

  return {
    topology: { pattern, description, agentCount },
    orchestrator,
  };
}

// ─── Graph-Level HITL-Gate Injection before critical system sinks ────────────

function injectHitlGates(
  recs: Recs,
  nodes: BPMFlowNode[],
  edges: ProcessEdge[]
): HitlGateOverlay[] {
  const hitlGates: HitlGateOverlay[] = [];

  const isHumanCheckpoint = (n: BPMFlowNode) => {
    const ta = recs[n.id]?.targetArchitecture;
    return (
      ta === 'only_human' ||
      ta === 'hitl_human_assisted_agent' ||
      ta === 'hitl_agent_assisted_human' ||
      ((n.bpmnType === 'bpmn:UserTask' || n.bpmnType === 'bpmn:ManualTask') &&
        (n.data.subType === 'approval' || n.data.subType === 'compliance_check'))
    );
  };

  nodes
    .filter((sink) => sink.data.category === 'system_sink')
    .forEach((sink) => {
      const { errorTolerance, dataSensitivity } = sink.data.attributes;
      const isCritical =
        errorTolerance === 'critical_zero_tolerance' || dataSensitivity === 'strictly_confidential_pii';
      if (!isCritical) return;

      edges
        .filter((e) => e.target === sink.id)
        .forEach((edge) => {
          const source = nodes.find((n) => n.id === edge.source);
          if (!source || isHumanCheckpoint(source)) return;

          const gateId = `overlay-hitl-${edge.id}`;
          const reason =
            errorTolerance === 'critical_zero_tolerance'
              ? 'High-Stakes-Entscheidungsrisiko (Haftung / Compliance) im Zielsystem (R4)'
              : 'Personenbezogene / regulierte Daten (PII) im Zielsystem (R6)';

          hitlGates.push({
            id: gateId,
            label: 'Human-in-the-Loop Validierungs-Gate',
            edgeId: edge.id,
            sourceId: source.id,
            targetSinkId: sink.id,
            reason,
          });

          const sinkRec = recs[sink.id];
          if (sinkRec) {
            sinkRec.securityGuardrails = [
              ...new Set([
                ...sinkRec.securityGuardrails,
                `Human-in-the-Loop Validierungs-Gate vor Schreibzugriff injiziert (Pfad von „${source.data.label}“)`,
              ]),
            ];
          }
        });
    });

  return hitlGates;
}

// ─── MAIN EXPORT: Full System Evaluation (2-Stage Model) ─────────────────────

export function evaluateSystem(nodes: BPMFlowNode[], edges: ProcessEdge[]): SystemEvaluationResult {
  const nodeIds = new Set(nodes.map((n) => n.id));
  const bpmEdges = edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target));

  // Ensure fresh K5 & K6 graph metrics even if called directly without bpmnAdapter
  const graphMetricsMap = computeGraphMetrics(nodes, bpmEdges);

  // Stage 1 (R1–R7) + Stage 2 (Dim A–D) per node
  const nodeRecommendations: Recs = {};
  nodes.forEach((node) => {
    const metrics = graphMetricsMap[node.id];
    nodeRecommendations[node.id] = evaluateNode(node, nodes, bpmEdges, metrics);
  });

  // Graph-level HITL gates before critical system sinks
  const hitlGates = injectHitlGates(nodeRecommendations, nodes, bpmEdges);

  // Multi-Agent topology synthesis
  const { topology, orchestrator } = determineTopology(nodeRecommendations, nodes, bpmEdges);

  // Aggregate 2-stage summaries for ExecutivePanel
  const triggeredGatesSummary: SystemEvaluationResult['triggeredGatesSummary'] = [];
  let realtimeCount = 0;
  let batchCount = 0;
  let syncHitlCount = 0;
  let asyncHitlCount = 0;

  for (const node of nodes) {
    const rec = nodeRecommendations[node.id];
    for (const gate of rec.triggeredGates) {
      triggeredGatesSummary.push({
        nodeId: node.id,
        nodeLabel: node.data.label,
        gate,
      });
    }
    if (node.data.attributes.slaMode === 'realtime') realtimeCount += 1;
    else batchCount += 1;

    if (rec.executionStrategy.hitlSyncMode === 'synchronous') syncHitlCount += 1;
    else if (rec.executionStrategy.hitlSyncMode === 'asynchronous') asyncHitlCount += 1;
  }

  const dominantStrategy =
    realtimeCount > batchCount
      ? 'Echtzeit-Schwerpunkt: Schnelle Modelle & direkte menschliche Freigaben bevorzugen'
      : batchCount > realtimeCount
        ? 'Batch-Schwerpunkt: Kostenoptimierte Hintergrundverarbeitung & zeitversetzte Freigaben bevorzugen'
        : 'Gemischte Zeitanforderungen: Schnelle Modelle für Echtzeit-Schritte, sparsame Hintergrundverarbeitung für Batch-Schritte';

  return {
    nodeRecommendations,
    topologyRecommendation: topology,
    orchestrator,
    hitlGates,
    triggeredGatesSummary,
    latencyCostSummary: {
      realtimeCount,
      batchCount,
      syncHitlCount,
      asyncHitlCount,
      dominantStrategy,
    },
  };
}

// Re-export label helper for thesis & UI convenience
export { HUMAN_AGENCY_LABELS };
