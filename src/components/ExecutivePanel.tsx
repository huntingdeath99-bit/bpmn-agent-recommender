'use client';

import React from 'react';
import { useBPMStore } from '@/store/bpmStore';
import {
  TARGET_ARCHITECTURE_COLORS,
  TARGET_ARCHITECTURE_SHORT_LABELS,
  TOPOLOGY_LABELS,
  getExecutionModeInfo,
} from '@/types/bpm';
import type { SystemEvaluationResult } from '@/types/bpm';
import {
  ChevronDown,
  ChevronUp,
  Network,
  ShieldAlert,
  Gauge,
} from 'lucide-react';

export default function ExecutivePanel() {
  const evaluationResult = useBPMStore((s) => s.evaluationResult);
  const open = useBPMStore((s) => s.executivePanelOpen);
  const setOpen = useBPMStore((s) => s.setExecutivePanelOpen);

  if (!evaluationResult) return null;
  const { topologyRecommendation: topo, triggeredGatesSummary } = evaluationResult;
  const distinctGateCount = new Set(triggeredGatesSummary.map((entry) => entry.gate.ruleId)).size;

  return (
    <section
      className={`flex-shrink-0 flex flex-col bg-white dark:bg-zinc-900 border-t border-slate-200 dark:border-zinc-800 shadow-[0_-4px_12px_rgba(0,0,0,0.04)] ${
        open ? 'h-[22rem]' : 'h-11'
      }`}
    >
      {/* Bar */}
      <div className="h-11 flex-shrink-0 flex items-center gap-3 px-3 border-b border-slate-100 dark:border-zinc-800">
        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 whitespace-nowrap">
          <Network size={14} className="text-pink-500" />
          Multi-Agent-Architektur (Auswertung)
        </span>
        {!open && (
          <div className="flex items-center gap-4 text-[11px] text-slate-600 dark:text-slate-400 overflow-hidden">
            <span className="truncate">
              <strong className="text-pink-600 dark:text-pink-400">{TOPOLOGY_LABELS[topo.pattern]}</strong>
            </span>
            <span className="whitespace-nowrap">
              Gates aktiv: <strong className="text-slate-200">{distinctGateCount}</strong>
            </span>
          </div>
        )}
        <button
          onClick={() => setOpen(!open)}
          className="ml-auto p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500"
          title={open ? 'Einklappen' : 'Ausklappen'}
          aria-expanded={open}
        >
          {open ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
      </div>

      {open && (
        <div className="flex-1 overflow-y-auto p-4">
          <ArchitectureTab result={evaluationResult} />
        </div>
      )}
    </section>
  );
}

// ─── Tabs ────────────────────────────────────────────────────────────────────

function ArchitectureTab({ result }: { result: SystemEvaluationResult }) {
  const nodes = useBPMStore((s) => s.nodes);
  const topo = result.topologyRecommendation;
  const sortedNodes = [...nodes].sort((a, b) => a.position.x - b.position.x);

  const roleCounts = sortedNodes.reduce(
    (acc, n) => {
      const ta = result.nodeRecommendations[n.id]?.targetArchitecture;
      if (ta === 'single_agent' || ta === 'multi_agent') acc.ai += 1;
      else if (ta === 'hitl_human_assisted_agent' || ta === 'hitl_agent_assisted_human') acc.hitl += 1;
      else if (ta === 'bpms_classic' || ta === 'rpa') acc.classic += 1;
      else acc.human += 1;
      return acc;
    },
    { ai: 0, hitl: 0, classic: 0, human: 0 }
  );

  const lc = result.latencyCostSummary;

  // Group triggered gates by ruleId (R1–R7) so each gate appears only once with a compact count badge
  const groupedGates = Array.from(
    result.triggeredGatesSummary
      .reduce<
        Map<
          string,
          {
            gate: SystemEvaluationResult['triggeredGatesSummary'][number]['gate'];
            nodeLabels: string[];
            count: number;
          }
        >
      >((map, { nodeLabel, gate }) => {
        const existing = map.get(gate.ruleId);
        if (existing) {
          existing.count += 1;
          if (!existing.nodeLabels.includes(nodeLabel)) {
            existing.nodeLabels.push(nodeLabel);
          }
        } else {
          map.set(gate.ruleId, { gate, nodeLabels: [nodeLabel], count: 1 });
        }
        return map;
      }, new Map())
      .values()
  ).sort((a, b) => a.gate.ruleId.localeCompare(b.gate.ruleId));

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
      {/* Col 1: Topology & Role Distribution */}
      <div className="space-y-3">
        <div className="rounded-lg p-3 bg-gradient-to-br from-pink-50 to-purple-50 dark:from-pink-950/30 dark:to-purple-950/30">
          <div className="text-[10px] uppercase font-bold tracking-wider text-pink-600 dark:text-pink-400">
            Empfohlene Topologie
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {TOPOLOGY_LABELS[topo.pattern]}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{topo.description}</p>
        </div>
        <div className="grid grid-cols-4 gap-1.5 text-[11px]">
          <Stat label="🤖 KI-Agent" value={String(roleCounts.ai)} />
          <Stat label="🤝 HITL" value={String(roleCounts.hitl)} />
          <Stat label="⚙️ BPMS/RPA" value={String(roleCounts.classic)} />
          <Stat label="👤 Mensch" value={String(roleCounts.human)} />
        </div>
      </div>

      {/* Col 2: Triggered Hard Constraints (R1–R7) */}
      <div className="space-y-2.5">
        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <ShieldAlert size={13} className="text-rose-400" />
          Ausgelöste Gates (Stufe 1: R1–R7)
        </div>
        {groupedGates.length === 0 ? (
          <div className="text-[10.5px] text-slate-500">Keine Hard-Constraints im Prozess ausgelöst.</div>
        ) : (
          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            {groupedGates.map(({ gate, nodeLabels, count }) => (
              <div
                key={gate.ruleId}
                className={`rounded-md p-2 text-[10px] leading-snug border ${
                  gate.severity === 'hard_constraint'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                }`}
              >
                <div className="font-bold flex items-center justify-between gap-1.5">
                  <span>
                    {gate.ruleId}: {gate.name}
                  </span>
                  {count > 1 && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold shrink-0 ${
                        gate.severity === 'hard_constraint'
                          ? 'bg-rose-500/25 text-rose-100'
                          : 'bg-amber-500/25 text-amber-100'
                      }`}
                      title={`Ausgelöst bei ${count} Schritten: ${nodeLabels.join(', ')}`}
                    >
                      {count}×
                    </span>
                  )}
                </div>
                <div className="opacity-85 mt-0.5">{gate.reason}</div>
                <div className="opacity-65 mt-1 text-[9px] truncate" title={nodeLabels.join(', ')}>
                  Betrifft: {nodeLabels.join(', ')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Col 3: Dimension D (Latency-Cost Strategy) */}
      <div className="space-y-2.5">
        <div className="rounded-lg bg-slate-50 dark:bg-zinc-800 p-2.5 space-y-1.5">
          <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <Gauge size={12} className="text-violet-400" />
            Latenz-Kosten-Strategie (Dim. D)
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            <div className="rounded bg-zinc-900/70 px-2 py-1 text-slate-300">
              ⚡ Echtzeit: <strong className="text-white">{lc.realtimeCount}</strong> (Sync-HITL: {lc.syncHitlCount})
            </div>
            <div className="rounded bg-zinc-900/70 px-2 py-1 text-slate-300">
              📦 Batch: <strong className="text-white">{lc.batchCount}</strong> (Async-HITL: {lc.asyncHitlCount})
            </div>
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">{lc.dominantStrategy}</div>
        </div>
      </div>

      {/* Col 4: Process Chain with Target Architectures, Agency Levels & Add-ons */}
      <div>
        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1.5">
          Ziel-Architektur & Agency (A1–A5) je Schritt
        </div>
        <ol className="space-y-1.5">
          {sortedNodes.map((n, i) => {
            const rec = result.nodeRecommendations[n.id];
            const execInfo = getExecutionModeInfo(n, rec);
            return (
              <li key={n.id} className="flex items-center gap-1.5 text-[10.5px]">
                <span className="w-4 text-slate-400 text-right">{i + 1}.</span>
                {rec && (
                  <span
                    className="px-1.5 py-0.5 rounded text-white text-[9.5px] font-bold whitespace-nowrap"
                    style={{ backgroundColor: TARGET_ARCHITECTURE_COLORS[rec.targetArchitecture] }}
                    title={execInfo.detailLabel}
                  >
                    {TARGET_ARCHITECTURE_SHORT_LABELS[rec.targetArchitecture]}
                    {rec.humanAgencyLevel !== 'N/A' && rec.humanAgencyLevel !== 'HUMAN_ONLY'
                      ? ` (${rec.humanAgencyLevel})`
                      : ''}
                  </span>
                )}
                {rec && rec.addons.length > 0 && (
                  <span className="px-1 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[9px] font-semibold whitespace-nowrap">
                    +{rec.addons.length} Add-on{rec.addons.length > 1 ? 's' : ''}
                  </span>
                )}
                <span className="truncate text-slate-600 dark:text-slate-300">{n.data.label}</span>
              </li>
            );
          })}
          {sortedNodes.length === 0 && <li className="text-[11px] text-slate-500">Keine Schritte im Prozess.</li>}
        </ol>
      </div>
    </div>
  );
}

// ─── Small UI pieces ─────────────────────────────────────────────────────────

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex-1 rounded-lg bg-slate-50 dark:bg-zinc-800 p-2">
      <div className="text-[9px] text-slate-500">{label}</div>
      <div className="text-base font-bold text-slate-900 dark:text-slate-100">{value}</div>
    </div>
  );
}
