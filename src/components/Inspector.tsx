'use client';

import React, { useRef, useState } from 'react';
import { useBPMStore } from '@/store/bpmStore';
import type {
  AgentRecommendation,
  BPMFlowNode,
  DataSensitivity,
  DataStructure,
  ErrorTolerance,
  NodeCategory,
  NodeSubType,
  Scale1to5,
  SlaMode,
} from '@/types/bpm';
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  HUMAN_AGENCY_LABELS,
  ORCHESTRATION_PATTERN_LABELS,
  SUBTYPE_CATEGORY,
  SUBTYPE_LABELS,
  TARGET_ARCHITECTURE_COLORS,
  TARGET_ARCHITECTURE_LABELS,
  TARGET_ARCHITECTURE_SHORT_LABELS,
  getExecutionModeInfo,
} from '@/types/bpm';
import { BPMN_TYPE_GERMAN_LABEL } from '@/lib/bpmnAdapter';
import {
  Settings,
  Shield,
  Lock,
  X,
  Trash2,
  Info,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  ShieldAlert,
  Layers,
  Gauge,
  Puzzle,
} from 'lucide-react';

const SUBTYPES_BY_CATEGORY: Array<{ category: NodeCategory; items: NodeSubType[] }> = [
  {
    category: 'trigger',
    items: ['event_input', 'scheduled'],
  },
  {
    category: 'manual_task',
    items: ['manual_task', 'communication'],
  },
  {
    category: 'logic_gate',
    items: ['decision_branch', 'parallel_gateway', 'approval'],
  },
  {
    category: 'system_sink',
    items: ['info_system'],
  },
];

export default function Inspector() {
  const nodes = useBPMStore((s) => s.nodes);
  const selectedNodeId = useBPMStore((s) => s.selectedNodeId);
  const isEvaluationMode = useBPMStore((s) => s.isEvaluationMode);
  const evaluationResult = useBPMStore((s) => s.evaluationResult);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);

  return (
    <aside className="w-84 flex-shrink-0 bg-white dark:bg-zinc-900 border-l border-slate-200 dark:border-zinc-800 overflow-y-auto">
      {selectedNode ? (
        <NodeInspector key={selectedNode.id} node={selectedNode} isEvaluationMode={isEvaluationMode} />
      ) : (
        <EmptyInspector
          isEvaluationMode={isEvaluationMode}
          agentCount={evaluationResult?.topologyRecommendation.agentCount ?? 0}
          nodeCount={nodes.length}
        />
      )}
    </aside>
  );
}

// ─── Empty state ─────────────────────────────────────────────────────────────

function EmptyInspector({
  isEvaluationMode,
  agentCount,
  nodeCount,
}: {
  isEvaluationMode: boolean;
  agentCount: number;
  nodeCount: number;
}) {
  return (
    <div className="p-4 text-center text-slate-400 dark:text-slate-500 text-sm mt-20">
      <Settings size={40} className="mx-auto mb-3 opacity-40" />
      <p className="font-medium">Kein Baustein ausgewählt</p>
      <p className="text-xs mt-1">
        Klicken Sie auf ein BPMN-Element auf der Arbeitsfläche, um dessen Kriterien (K1–K11) zu bearbeiten.
      </p>
      {isEvaluationMode && (
        <div className="mt-6 text-left bg-pink-50 dark:bg-pink-950/20 text-pink-800 dark:text-pink-300 rounded-lg p-3 text-[11px] leading-relaxed">
          <strong>{agentCount}</strong> von <strong>{nodeCount}</strong> Schritten nutzen KI-Agenten (inkl. HITL).
          Wählen Sie ein Element, um Ziel-Architektur, Gates (R1–R7), Agency-Stufe (A1–A5) und WSM-Scores zu prüfen.
        </div>
      )}
    </div>
  );
}

// ─── Node inspector ──────────────────────────────────────────────────────────

function NodeInspector({ node, isEvaluationMode }: { node: BPMFlowNode; isEvaluationMode: boolean }) {
  const setSelectedNodeId = useBPMStore((s) => s.setSelectedNodeId);
  const updateNodeAttributes = useBPMStore((s) => s.updateNodeAttributes);
  const updateNodeSubType = useBPMStore((s) => s.updateNodeSubType);
  const updateNodeLabel = useBPMStore((s) => s.updateNodeLabel);
  const removeNode = useBPMStore((s) => s.removeNode);

  const [showExtendedCriteria, setShowExtendedCriteria] = useState(true);

  const { attributes, agentRecommendation, label, category, subType } = node.data;
  const update = (attrs: Parameters<typeof updateNodeAttributes>[1]) => updateNodeAttributes(node.id, attrs);

  const dailyWorkloadMinutes = attributes.frequencyPerDay * attributes.durationMinutes;
  const execInfo = getExecutionModeInfo(node, isEvaluationMode ? agentRecommendation : undefined);
  const gm = agentRecommendation?.graphMetrics ?? node.graphMetrics;

  return (
    <>
      {/* Header */}
      <div className="p-3 border-b border-slate-200 dark:border-zinc-800 space-y-2">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded text-white"
              style={{ backgroundColor: CATEGORY_COLORS[category] }}
            >
              {CATEGORY_LABELS[category]}
            </span>
            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-slate-300">
              {BPMN_TYPE_GERMAN_LABEL[node.bpmnType] ?? node.bpmnType}
            </span>
          </div>
          <div className="flex gap-1">
            <button
              onClick={() => removeNode(node.id)}
              className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950 text-red-400 hover:text-red-600 transition-colors"
              title="BPMN-Element entfernen"
            >
              <Trash2 size={14} />
            </button>
            <button
              onClick={() => {
                useBPMStore.getState().modelerBridge?.selectNode(null);
                setSelectedNodeId(null);
              }}
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400"
              title="Schließen"
            >
              <X size={14} />
            </button>
          </div>
        </div>
        <input
          value={label}
          onChange={(e) => updateNodeLabel(node.id, e.target.value)}
          className="w-full text-sm font-bold bg-transparent text-slate-900 dark:text-slate-100 border-b border-transparent hover:border-slate-200 focus:border-blue-500 focus:outline-none py-0.5"
          aria-label="Bezeichnung"
        />
        <div className="text-[10px] text-slate-500 dark:text-slate-400">
          K5 Tageslast: <strong>{dailyWorkloadMinutes} Min./Tag</strong> ({(dailyWorkloadMinutes / 60).toFixed(1)} Std./Tag)
        </div>

        {/* Human vs. Machine Execution Role Box (shown only in Modeler mode; Evaluation mode has the 2-Stage card below) */}
        {!isEvaluationMode && (
          <div
            className="rounded-lg p-2 text-white text-[10.5px] space-y-0.5 shadow-sm"
            style={{ backgroundColor: execInfo.color }}
          >
            <div className="font-bold flex items-center justify-between">
              <span>{execInfo.shortLabel}</span>
              <span className="text-[9px] bg-white/20 px-1.5 py-0.5 rounded">Ist-Rolle</span>
            </div>
            <div className="text-[10px] opacity-95 leading-snug">{execInfo.description}</div>
          </div>
        )}
      </div>

      {/* 2-Stage Recommendation & Agent Blueprint (Evaluation Mode) */}
      {isEvaluationMode && agentRecommendation && (
        <TwoStageEvaluationSection rec={agentRecommendation} />
      )}

      {/* Basis-Attribute (K2, K7, K8, K11 + ROI/API) */}
      <div className="p-3 space-y-3.5">
        <SectionTitle>Prozessschritt & Basis-Attribute</SectionTitle>

        <div>
          <label className="text-[11px] text-slate-600 dark:text-slate-400 mb-1 block">
            Fachlicher Prozesstyp (für KI-Analyse)
          </label>
          <select
            value={subType}
            onChange={(e) => updateNodeSubType(node.id, e.target.value as NodeSubType, false)}
            className="w-full px-2 py-1.5 text-xs rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {SUBTYPES_BY_CATEGORY.map((group) => (
              <optgroup key={group.category} label={CATEGORY_LABELS[group.category]}>
                {group.items.map((st) => (
                  <option key={st} value={st}>
                    {SUBTYPE_LABELS[st]} ({CATEGORY_LABELS[SUBTYPE_CATEGORY[st]]})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <SegmentedControl
          label="K2: Datenstruktur"
          value={attributes.dataStructure}
          options={[
            { value: 'structured', label: 'Strukturiert' },
            { value: 'semi_structured', label: 'Semi-Strukt.' },
            { value: 'unstructured', label: 'Unstrukturiert' },
          ]}
          onChange={(v) => update({ dataStructure: v as DataStructure })}
        />
        <SliderControl
          label="K11: Fallvolumen (Häufigkeit/Tag)"
          value={attributes.frequencyPerDay}
          min={1}
          max={500}
          unit="x/Tag"
          onChange={(v) => update({ frequencyPerDay: v })}
        />
        <SliderControl
          label="K5: Bearbeitungsdauer je Fall"
          value={attributes.durationMinutes}
          min={1}
          max={120}
          unit="Min."
          onChange={(v) => update({ durationMinutes: v })}
        />

        <SectionTitle>Risiko &amp; Datensouveränität (K7, K8)</SectionTitle>

        <SegmentedControl
          label="K7: Entscheidungs- & Fehlerrisiko"
          value={attributes.errorTolerance}
          options={[
            { value: 'high', label: 'Low-Stakes (geringe Auswirkung)' },
            { value: 'medium', label: 'Operativ / Ökonomisch' },
            { value: 'critical_zero_tolerance', label: 'High-Stakes (Haftung / Compliance)' },
          ]}
          onChange={(v) => update({ errorTolerance: v as ErrorTolerance })}
        />
        <SegmentedControl
          label="K8: Datensouveränität & Security"
          value={attributes.dataSensitivity}
          options={[
            { value: 'public', label: 'Unkritische Daten (kein PII)' },
            { value: 'internal', label: 'Interne Unternehmensdaten (RBAC)' },
            { value: 'strictly_confidential_pii', label: 'Personenbezogene / regulierte Daten (PII)' },
          ]}
          onChange={(v) => update({ dataSensitivity: v as DataSensitivity })}
        />

        {/* Collapsible Extended Criteria Section (K1, K3, K4, K9, K10 + Auto K5/K6) */}
        <div className="border-t border-slate-200 dark:border-zinc-800 pt-3">
          <button
            type="button"
            onClick={() => setShowExtendedCriteria((v) => !v)}
            className="w-full flex items-center justify-between text-left group"
          >
            <SectionTitle>Erweiterte Kriterien (K1–K11)</SectionTitle>
            <span className="text-slate-400 group-hover:text-slate-200">
              {showExtendedCriteria ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </span>
          </button>

          {showExtendedCriteria && (
            <div className="mt-3 space-y-3.5">
              <ScaleSliderControl
                label="K1: Variabilität (1 = skriptbar, 5 = offen)"
                value={attributes.determinismLevel}
                lowHint="Deterministisch"
                highHint="Hochvariabel"
                onChange={(v) => update({ determinismLevel: v })}
              />
              <ScaleSliderControl
                label="K3: Wissensintensität (RAG-Trigger)"
                value={attributes.knowledgeIntensity}
                lowHint="Gering"
                highHint="Richtlinien/Doku"
                onChange={(v) => update({ knowledgeIntensity: v })}
              />
              <ScaleSliderControl
                label="K4: Aufgabenkomplexität (R5 ≥ 4)"
                value={attributes.taskComplexity}
                lowHint="Einfach"
                highHint="Hochkomplex"
                onChange={(v) => update({ taskComplexity: v })}
              />
              <ScaleSliderControl
                label="K9: Empathie & Ermessen (R3 ≥ 4)"
                value={attributes.empathyRequirement}
                lowHint="Technisch"
                highHint="Empathisch/Sensibel"
                onChange={(v) => update({ empathyRequirement: v })}
              />
              <SegmentedControl
                label="K10: SLA / Zeitkritikalität (Dim. D)"
                value={attributes.slaMode}
                options={[
                  { value: 'realtime', label: '⚡ Echtzeit' },
                  { value: 'batch', label: '📦 Batch' },
                ]}
                onChange={(v) => update({ slaMode: v as SlaMode })}
              />

              {/* Auto-computed Graph Metrics (K5 & K6) */}
              {gm && (
                <div className="rounded-lg bg-slate-50 dark:bg-zinc-800/80 p-2 space-y-1.5 border border-slate-200/70 dark:border-zinc-700/60">
                  <div className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    Automatische Graph-Metriken (K5 & K6)
                  </div>
                  <div className="flex flex-wrap gap-1 text-[9.5px]">
                    <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-slate-200">
                      K5 Last: {gm.dailyWorkloadMinutes} Min./Tag
                    </span>
                    {gm.isBottleneck && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 font-semibold">
                        🔥 Prozess-Engpass
                      </span>
                    )}
                    {gm.precedesManualBottleneck && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-semibold">
                        ⚠ Vor manuellem Engpass (R2)
                      </span>
                    )}
                    {gm.isInCycle && (
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-semibold">
                        K6 Zyklus
                      </span>
                    )}
                    {gm.hasParallelGateway && (
                      <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-semibold">
                        K6 AND-Parallel
                      </span>
                    )}
                    {gm.hasXorGateway && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-semibold">
                        K6 XOR-Routing
                      </span>
                    )}
                    {gm.isMergeNode && (
                      <span className="px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 font-semibold">
                        K6 Merge (Fan-In ≥ 2)
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {isEvaluationMode && (
          <div className="flex items-start gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-zinc-800 rounded p-2">
            <Info size={11} className="mt-0.5 flex-shrink-0" />
            Änderungen an K1–K11 werden sofort neu evaluiert.
          </div>
        )}
      </div>
    </>
  );
}

// ─── 2-Stage Evaluation Output ───────────────────────────────────────────────

function TwoStageEvaluationSection({ rec }: { rec: AgentRecommendation }) {
  const [showScores, setShowScores] = useState(false);

  const targetColor = TARGET_ARCHITECTURE_COLORS[rec.targetArchitecture];

  return (
    <div className="border-b border-slate-200 dark:border-zinc-800 p-3 space-y-3">
      <SectionTitle>
        <span className="flex items-center gap-1.5">
          <Layers size={12} /> 2-Stufen-Empfehlung (K1–K11)
        </span>
      </SectionTitle>

      {/* Primary Recommendation Card */}
      <div className="rounded-lg p-3 text-white text-xs space-y-2" style={{ backgroundColor: targetColor }}>
        <div className="flex items-start justify-between gap-2">
          <div className="font-bold text-sm leading-tight">
            {TARGET_ARCHITECTURE_LABELS[rec.targetArchitecture]}
          </div>
          <span className="bg-black/25 px-1.5 py-0.5 rounded text-[10px] font-extrabold whitespace-nowrap">
            {rec.humanAgencyLevel}
          </span>
        </div>

        <div className="text-[10px] opacity-90">{HUMAN_AGENCY_LABELS[rec.humanAgencyLevel]}</div>

        <div className="flex flex-wrap items-center gap-1.5">
          {rec.targetArchitecture !== 'only_human' && (
            <span className="bg-white/20 px-2 py-0.5 rounded text-[10px] font-bold">
              WSM-Fit: {rec.automationFitScore}%
            </span>
          )}
          {rec.orchestrationPattern !== 'none' && (
            <span className="bg-black/25 px-2 py-0.5 rounded text-[10px] font-semibold">
              K6: {ORCHESTRATION_PATTERN_LABELS[rec.orchestrationPattern]}
            </span>
          )}
        </div>

        {rec.targetArchitecture !== 'only_human' && (
          <div className="h-1.5 bg-white/25 rounded-full overflow-hidden">
            <div className="h-full bg-white rounded-full" style={{ width: `${rec.automationFitScore}%` }} />
          </div>
        )}
      </div>

      {/* Bottleneck Relocation Warning (R2) */}
      {rec.bottleneckRelocationWarning && (
        <div className="rounded-lg p-2 bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] flex items-start gap-1.5 leading-snug">
          <AlertTriangle size={12} className="mt-0.5 flex-shrink-0 text-amber-400" />
          <div>{rec.bottleneckRelocationWarning}</div>
        </div>
      )}

      {/* Stage 1: Triggered Gates (R1–R7) */}
      {rec.triggeredGates.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200">
            <ShieldAlert size={12} className="text-rose-400" />
            Ausgelöste Gates (Stufe 1: R1–R7)
          </div>
          {rec.triggeredGates.map((g) => (
            <div
              key={g.ruleId}
              className={`rounded-lg p-2 text-[10px] leading-snug border ${
                g.severity === 'hard_constraint'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
              }`}
            >
              <div className="font-bold flex items-center justify-between gap-1">
                <span>
                  {g.ruleId}: {g.name}
                </span>
                {g.reference && <span className="text-[9px] opacity-75">{g.reference}</span>}
              </div>
              <div className="mt-0.5 opacity-90">{g.reason}</div>
              {g.blockedArchitectures.length > 0 && (
                <div className="mt-1 text-[9px] opacity-80">
                  Gesperrt:{' '}
                  {g.blockedArchitectures.map((a) => TARGET_ARCHITECTURE_SHORT_LABELS[a]).join(', ')}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Stage 2, Dimension C: Add-ons */}
      {rec.addons.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200">
            <Puzzle size={12} className="text-cyan-400" />
            Architektur-Add-ons (Dim. C)
          </div>
          <div className="flex flex-wrap gap-1">
            {rec.addons.map((addon) => (
              <span
                key={addon.id}
                title={addon.reason}
                className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
              >
                + {addon.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Stage 2, Dimension D: Latency-Cost Execution Strategy */}
      <div className="rounded-lg bg-slate-50 dark:bg-zinc-800/90 p-2 text-[10px] space-y-1 border border-slate-200/70 dark:border-zinc-700/60">
        <div className="flex items-center justify-between font-bold text-slate-700 dark:text-slate-200">
          <span className="flex items-center gap-1">
            <Gauge size={11} className="text-violet-400" />
            Strategie (Dim. D: Latenz/Kosten)
          </span>
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300">
            {rec.executionStrategy.modelTier === 'fast_low_latency'
              ? '⚡ Low-Latency-Modell'
              : '📦 Kostenoptimiertes Batch-Modell'}
          </span>
        </div>
        <div className="text-slate-600 dark:text-slate-400 leading-snug">
          {rec.executionStrategy.lambdaNote}
        </div>
      </div>

      {/* Collapsible WSM Score Overview */}
      <div className="rounded-lg border border-slate-200 dark:border-zinc-700/80 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowScores((v) => !v)}
          className="w-full flex items-center justify-between px-2.5 py-1.5 text-[10.5px] font-bold bg-slate-50 dark:bg-zinc-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-zinc-700/70"
        >
          <span>WSM-Score-Übersicht (7 Architekturen)</span>
          {showScores ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>
        {showScores && (
          <div className="p-2 space-y-1.5 bg-white dark:bg-zinc-900">
            {rec.architectureScores.map((entry) => {
              const isWinner = entry.architecture === rec.targetArchitecture;
              return (
                <div
                  key={entry.architecture}
                  className={`text-[10px] space-y-0.5 ${entry.blocked ? 'opacity-45' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                      {isWinner ? '★ ' : ''}
                      {TARGET_ARCHITECTURE_SHORT_LABELS[entry.architecture]}
                    </span>
                    <span className="whitespace-nowrap font-bold text-slate-600 dark:text-slate-300">
                      {entry.blocked ? `Gesperrt (${entry.blockedBy.join(',')})` : `${entry.score}/100`}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${entry.score}%`,
                        backgroundColor: entry.blocked
                          ? '#52525b'
                          : TARGET_ARCHITECTURE_COLORS[entry.architecture],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reasoning */}
      <InfoBox title="Begründung">{rec.reasoning}</InfoBox>

      {/* Guardrails */}
      {rec.securityGuardrails.length > 0 && (
        <div className="space-y-1">
          <div className="flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
            <Shield size={12} />
            Sicherheits-Guardrails
          </div>
          {rec.securityGuardrails.map((g) => (
            <div
              key={g}
              className="flex items-start gap-1.5 px-2 py-1 bg-amber-50 dark:bg-amber-950/30 rounded text-[10px] text-amber-800 dark:text-amber-300"
            >
              <Lock size={9} className="mt-0.5 flex-shrink-0" />
              {g}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function InfoBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-slate-50 dark:bg-zinc-800 rounded-lg p-2.5 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
      <div className="font-semibold mb-0.5 text-slate-900 dark:text-slate-100">{title}:</div>
      {children}
    </div>
  );
}

// ─── Controls ────────────────────────────────────────────────────────────────

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">{children}</div>
  );
}

function SliderControl({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const cancelledRef = useRef(false);

  const commit = (raw: string) => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      setIsFocused(false);
      return;
    }
    const parsed = Math.round(Number(raw.replace(',', '.')));
    if (!Number.isNaN(parsed) && raw.trim() !== '') {
      const clamped = Math.max(min, Math.min(max, parsed));
      if (clamped !== value) {
        onChange(clamped);
      }
    }
    setIsFocused(false);
  };

  return (
    <div>
      <div className="flex justify-between items-center gap-2 mb-1">
        <label className="text-[11px] text-slate-600 dark:text-slate-400">{label}</label>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            step={1}
            value={isFocused ? draft : value}
            aria-label={`${label} (Zahleneingabe)`}
            onFocus={(e) => {
              cancelledRef.current = false;
              setDraft(String(value));
              setIsFocused(true);
              e.currentTarget.select();
            }}
            onChange={(e) => {
              const next = e.target.value;
              setDraft(next);
              const parsed = Math.round(Number(next));
              if (next.trim() !== '' && !Number.isNaN(parsed) && parsed >= min && parsed <= max) {
                onChange(parsed);
              }
            }}
            onBlur={() => commit(draft)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                cancelledRef.current = true;
                setDraft(String(value));
                setIsFocused(false);
                e.currentTarget.blur();
              }
            }}
            className="w-14 px-1.5 py-0.5 text-right text-[11px] font-bold rounded border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={Math.max(min, Math.min(max, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className="w-full h-1.5 bg-slate-200 dark:bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-blue-500
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5
          [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer
          [&::-webkit-slider-thumb]:shadow-md"
      />
    </div>
  );
}

function ScaleSliderControl({
  label,
  value,
  lowHint,
  highHint,
  onChange,
}: {
  label: string;
  value: Scale1to5;
  lowHint: string;
  highHint: string;
  onChange: (v: Scale1to5) => void;
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const cancelledRef = useRef(false);

  const commit = (raw: string) => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      setIsFocused(false);
      return;
    }
    const parsed = Math.round(Number(raw));
    if (!Number.isNaN(parsed) && raw.trim() !== '') {
      const clamped = Math.max(1, Math.min(5, parsed)) as Scale1to5;
      if (clamped !== value) {
        onChange(clamped);
      }
    }
    setIsFocused(false);
  };

  return (
    <div>
      <div className="flex justify-between items-center gap-2 mb-1">
        <label className="text-[11px] text-slate-600 dark:text-slate-400">{label}</label>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={5}
            step={1}
            value={isFocused ? draft : value}
            aria-label={`${label} (1 bis 5)`}
            onFocus={(e) => {
              cancelledRef.current = false;
              setDraft(String(value));
              setIsFocused(true);
              e.currentTarget.select();
            }}
            onChange={(e) => {
              const next = e.target.value;
              setDraft(next);
              const parsed = Math.round(Number(next));
              if (next.trim() !== '' && !Number.isNaN(parsed) && parsed >= 1 && parsed <= 5) {
                onChange(parsed as Scale1to5);
              }
            }}
            onBlur={() => commit(draft)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                cancelledRef.current = true;
                setDraft(String(value));
                setIsFocused(false);
                e.currentTarget.blur();
              }
            }}
            className="w-8 px-1 py-0.5 text-center text-[11px] font-bold rounded border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-blue-500 dark:text-blue-400 focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-violet-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">/ 5</span>
        </div>
      </div>
      <input
        type="range"
        min={1}
        max={5}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value) as Scale1to5)}
        aria-label={label}
        className="w-full h-1.5 bg-slate-200 dark:bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-violet-500
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5
          [&::-webkit-slider-thumb]:bg-violet-500 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer
          [&::-webkit-slider-thumb]:shadow-md"
      />
      <div className="flex justify-between text-[9px] text-slate-500 mt-0.5">
        <span>1: {lowHint}</span>
        <span>5: {highHint}</span>
      </div>
    </div>
  );
}

function SegmentedControl({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const isStacked = options.some((opt) => opt.label.length > 16);
  const layoutClass = isStacked
    ? 'flex flex-col gap-0.5'
    : `grid ${options.length === 2 ? 'grid-cols-2' : 'grid-cols-3'} gap-0.5`;
  return (
    <div>
      <label className="text-[11px] text-slate-600 dark:text-slate-400 mb-1 block">{label}</label>
      <div
        className={`${layoutClass} bg-slate-100 dark:bg-zinc-800 rounded-lg p-0.5`}
        role="radiogroup"
        aria-label={label}
      >
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={value === opt.value}
            title={opt.label}
            onClick={() => onChange(opt.value)}
            className={`min-w-0 flex items-center ${
              isStacked ? 'justify-start text-left px-2.5 py-1.5' : 'justify-center text-center px-1.5 py-1.5'
            } text-[11px] leading-tight whitespace-normal font-medium rounded-md transition-all ${
              value === opt.value
                ? 'bg-white dark:bg-zinc-700 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
