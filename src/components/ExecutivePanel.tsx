'use client';

import React, { useEffect } from 'react';
import { useBPMStore } from '@/store/bpmStore';
import { TOPOLOGY_LABELS } from '@/types/bpm';
import type { SystemEvaluationResult } from '@/types/bpm';
import {
  ChevronDown,
  ChevronUp,
  Network,
  ShieldAlert,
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
  const setHighlightedNodeIds = useBPMStore((s) => s.setHighlightedNodeIds);
  const topo = result.topologyRecommendation;
  const sortedNodes = [...nodes].sort((a, b) => a.position.x - b.position.x);

  useEffect(() => {
    return () => setHighlightedNodeIds([]);
  }, [setHighlightedNodeIds]);

  const roleNodeIds = sortedNodes.reduce(
    (acc, n) => {
      const ta = result.nodeRecommendations[n.id]?.targetArchitecture;
      if (ta === 'single_agent' || ta === 'multi_agent') acc.ai.push(n.id);
      else if (ta === 'hitl_human_assisted_agent' || ta === 'hitl_agent_assisted_human') acc.hitl.push(n.id);
      else if (ta === 'bpms_classic' || ta === 'rpa') acc.classic.push(n.id);
      else acc.human.push(n.id);
      return acc;
    },
    { ai: [] as string[], hitl: [] as string[], classic: [] as string[], human: [] as string[] }
  );

  // Group triggered gates by ruleId (R1–R7) so each gate appears only once with a compact count badge
  const groupedGates = Array.from(
    result.triggeredGatesSummary
      .reduce<
        Map<
          string,
          {
            gate: SystemEvaluationResult['triggeredGatesSummary'][number]['gate'];
            nodeIds: string[];
            nodeLabels: string[];
            count: number;
          }
        >
      >((map, { nodeId, nodeLabel, gate }) => {
        const existing = map.get(gate.ruleId);
        if (existing) {
          existing.count += 1;
          if (!existing.nodeIds.includes(nodeId)) {
            existing.nodeIds.push(nodeId);
          }
          if (!existing.nodeLabels.includes(nodeLabel)) {
            existing.nodeLabels.push(nodeLabel);
          }
        } else {
          map.set(gate.ruleId, { gate, nodeIds: [nodeId], nodeLabels: [nodeLabel], count: 1 });
        }
        return map;
      }, new Map())
      .values()
  ).sort((a, b) => a.gate.ruleId.localeCompare(b.gate.ruleId));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Col 1: Topology & Role Distribution */}
      <div className="space-y-3">
        <div className="rounded-lg p-3 bg-gradient-to-br from-pink-50 to-purple-50 dark:from-pink-950/30 dark:to-purple-950/30">
          <div className="text-[10px] uppercase font-bold tracking-wider text-pink-600 dark:text-pink-400">
            Zusammenfassende Empfehlung
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {TOPOLOGY_LABELS[topo.pattern]}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{topo.description}</p>
        </div>
        <div className="grid grid-cols-4 gap-1.5 text-[11px]">
          <Stat
            label="🤖 KI-Agent"
            value={String(roleNodeIds.ai.length)}
            nodeIds={roleNodeIds.ai}
            onHighlight={setHighlightedNodeIds}
          />
          <Stat
            label="🤝 Human-in-the-Loop"
            value={String(roleNodeIds.hitl.length)}
            nodeIds={roleNodeIds.hitl}
            onHighlight={setHighlightedNodeIds}
          />
          <Stat
            label="⚙️ BPMS/RPA"
            value={String(roleNodeIds.classic.length)}
            nodeIds={roleNodeIds.classic}
            onHighlight={setHighlightedNodeIds}
          />
          <Stat
            label="👤 Mensch"
            value={String(roleNodeIds.human.length)}
            nodeIds={roleNodeIds.human}
            onHighlight={setHighlightedNodeIds}
          />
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
            {groupedGates.map(({ gate, nodeIds, nodeLabels, count }) => (
              <div
                key={gate.ruleId}
                onMouseEnter={() => setHighlightedNodeIds(nodeIds)}
                onMouseLeave={() => setHighlightedNodeIds([])}
                className={`rounded-md p-2 text-[10px] leading-snug border cursor-pointer transition-colors ${
                  gate.severity === 'hard_constraint'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-200 hover:bg-rose-500/20 hover:border-rose-400/70'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-200 hover:bg-amber-500/20 hover:border-amber-400/70'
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
    </div>
  );
}

// ─── Small UI pieces ─────────────────────────────────────────────────────────

function Stat({
  label,
  value,
  nodeIds,
  onHighlight,
}: {
  label: string;
  value: string;
  nodeIds: string[];
  onHighlight: (ids: string[]) => void;
}) {
  const hasNodes = nodeIds.length > 0;
  return (
    <div
      onMouseEnter={() => hasNodes && onHighlight(nodeIds)}
      onMouseLeave={() => onHighlight([])}
      className={`flex-1 flex flex-col justify-between rounded-lg bg-slate-50 dark:bg-zinc-800 p-2 border border-transparent transition-colors ${
        hasNodes ? 'cursor-pointer hover:border-rose-400/60 hover:bg-slate-100 dark:hover:bg-zinc-700/80' : ''
      }`}
    >
      <div className="text-[9px] leading-tight text-slate-500">{label}</div>
      <div className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">{value}</div>
    </div>
  );
}
