'use client';

import React, { useState } from 'react';
import { useBPMStore } from '@/store/bpmStore';
import { PROCESS_PRESETS } from '@/data/presets';
import {
  Workflow,
  Brain,
  Play,
  RotateCcw,
  ChevronDown,
  Receipt,
  Headphones,
  TrendingUp,
  Database,
  Sparkles,
  FileCode2,
  Info,
  X,
} from 'lucide-react';

const PRESET_ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  Receipt,
  Headphones,
  TrendingUp,
  Database,
};

export default function Header() {
  const isEvaluationMode = useBPMStore((s) => s.isEvaluationMode);
  const toggleEvaluationMode = useBPMStore((s) => s.toggleEvaluationMode);
  const loadPresetXml = useBPMStore((s) => s.loadPresetXml);
  const resetCanvas = useBPMStore((s) => s.resetCanvas);
  const exportBpmnXml = useBPMStore((s) => s.exportBpmnXml);
  const nodes = useBPMStore((s) => s.nodes);

  const [showPresets, setShowPresets] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showAbout, setShowAbout] = useState(false);

  const handleExportBpmn = async () => {
    const xml = await exportBpmnXml();
    const blob = new Blob([xml], { type: 'application/bpmn20-xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prozess-${new Date().toISOString().slice(0, 10)}.bpmn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    if (nodes.length === 0) {
      void resetCanvas();
      return;
    }
    setShowResetConfirm(true);
  };

  const confirmReset = () => {
    setShowResetConfirm(false);
    void resetCanvas();
  };

  const handleLoadPreset = (preset: (typeof PROCESS_PRESETS)[number]) => {
    setShowPresets(false);
    void loadPresetXml(preset.bpmnXml);
  };

  return (
    <header className="h-14 flex items-center justify-between px-4 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 flex-shrink-0 z-50">
      {/* Left: App Title & Mode */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
            <Workflow size={18} className="text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight">
                BPMN 2.0 → Agent Recommender
              </h1>
              <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                BPMN 2.0
              </span>
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              {isEvaluationMode ? (
                <>
                  <Brain size={10} className="text-pink-500" />
                  <span className="text-pink-600 dark:text-pink-400 font-semibold">
                    2. KI-Agenten-Architektur (Soll-Empfehlung)
                  </span>
                </>
              ) : (
                <>
                  <Workflow size={10} />
                  1. BPMN 2.0 Prozess-Modeler (Ist-Zustand)
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Center: Preset Selector */}
      <div className="flex items-center gap-2">
        <div className="relative">
          <button
            onClick={() => setShowPresets(!showPresets)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg
              bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700
              text-slate-700 dark:text-slate-300 transition-colors"
          >
            <Sparkles size={13} />
            KMU-Vorlagen (BPMN 2.0)
            <ChevronDown size={12} className={`transition-transform ${showPresets ? 'rotate-180' : ''}`} />
          </button>

          {showPresets && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowPresets(false)} />
              <div className="absolute top-full mt-1 left-0 w-80 bg-white dark:bg-zinc-900 rounded-xl shadow-xl border border-slate-200 dark:border-zinc-700 z-50 overflow-hidden">
                <div className="p-2 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                    Branchenspezifische BPMN 2.0 Vorlagen
                  </span>
                  <button onClick={() => setShowPresets(false)} className="text-slate-400 hover:text-slate-600">
                    <X size={14} />
                  </button>
                </div>
                {PROCESS_PRESETS.map((preset) => {
                  const Icon = PRESET_ICONS[preset.icon] || Workflow;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => handleLoadPreset(preset)}
                      className="w-full flex items-start gap-3 p-3 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors text-left"
                    >
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Icon size={16} className="text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {preset.title}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {preset.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={toggleEvaluationMode}
          disabled={nodes.length === 0}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all
            ${
              isEvaluationMode
                ? 'bg-pink-500 hover:bg-pink-600 text-white shadow-lg shadow-pink-500/25'
                : nodes.length === 0
                  ? 'bg-slate-200 dark:bg-zinc-800 text-slate-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg shadow-blue-500/25'
            }`}
        >
          {isEvaluationMode ? (
            <>
              <X size={13} />
              Zurück zum Modeler
            </>
          ) : (
            <>
              <Play size={13} />
              System Evaluieren & Optimieren
            </>
          )}
        </button>

        <div className="w-px h-6 bg-slate-200 dark:bg-zinc-700 mx-1" />

        <button
          onClick={() => void handleExportBpmn()}
          disabled={nodes.length === 0}
          className="flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-lg
            bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700
            text-slate-600 dark:text-slate-400 transition-colors disabled:opacity-40"
          title="Als standardkonforme BPMN 2.0 Datei (.bpmn) exportieren"
        >
          <FileCode2 size={12} />
          .BPMN
        </button>

        <button
          onClick={handleReset}
          className="flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-lg
            bg-slate-100 dark:bg-zinc-800 hover:bg-red-50 dark:hover:bg-red-950/30
            text-slate-600 dark:text-slate-400 hover:text-red-600 transition-colors"
          title="Reset"
        >
          <RotateCcw size={12} />
          Reset
        </button>

        <button
          onClick={() => setShowAbout(true)}
          className="flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-lg
            bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700
            text-slate-600 dark:text-slate-400 transition-colors"
          title="Über diesen Prototyp"
        >
          <Info size={12} />
          About
        </button>
      </div>

      {showAbout && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setShowAbout(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Über diesen Prototyp"
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                  <Info size={16} className="text-white" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight">
                    Über diesen Prototyp
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    BPMN 2.0 → Agent Recommender · Forschungsprototyp
                  </div>
                </div>
              </div>
              <button
                onClick={() => setShowAbout(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-400 hover:text-slate-200 transition-colors"
                aria-label="Schließen"
              >
                <X size={15} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 space-y-3 max-h-[75vh] overflow-y-auto">
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 p-3.5 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Wissenschaftlicher Hinweis &amp; Haftungsausschluss
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Bei dieser Anwendung handelt es sich um einen Forschungsprototyp zur Visualisierung und Evaluierung
                  einer wissenschaftlichen Arbeit. Alle generierten Empfehlungen dienen ausschließlich als unverbindliche
                  Orientierungshilfe; für Vollständigkeit, Richtigkeit oder den produktiven Einsatz wird keine Haftung
                  übernommen.
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 p-3.5 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                  KI-Unterstützung &amp; Entwicklungsumgebung
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Zur Entwicklung und technischen Umsetzung wurden folgende KI-Modelle und Werkzeuge unterstützend
                  genutzt:
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[
                    'Claude Sonnet 5.5',
                    'Claude Opus 5.5',
                    'Gemini 4.0 Neon',
                    'Gemini 4.0 Argon',
                    'Gemini 4.0 Hydrogen',
                    'Gemini 4.0 Carbon',
                    'Antigravity',
                  ].map((tool) => (
                    <span
                      key={tool}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800"
                    >
                      {tool}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 p-3.5 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Technische Basis (Open Source)
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Der Prototyp basiert auf folgenden offenen Web- und BPMN-Komponenten:
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[
                    'bpmn-js (OMG BPMN 2.0)',
                    'Next.js',
                    'React',
                    'TypeScript',
                    'Tailwind CSS',
                    'Zustand',
                    'Lucide Icons',
                  ].map((lib) => (
                    <span
                      key={lib}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                    >
                      {lib}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 p-3.5 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Versionierung &amp; Konzeption
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Für Quellcode-Verwaltung sowie die Dokumentation der Kriterienlogik kamen zum Einsatz:
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {['Git / GitHub', 'Obsidian'].map((tool) => (
                    <span
                      key={tool}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                    >
                      {tool}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end px-4 py-3 bg-slate-50 dark:bg-zinc-800/50 border-t border-slate-200 dark:border-zinc-800">
              <button
                onClick={() => setShowAbout(false)}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-sm transition-all"
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}

      {showResetConfirm && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setShowResetConfirm(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Arbeitsfläche leeren"
            className="w-full max-w-sm rounded-xl bg-zinc-900 border border-zinc-700 shadow-2xl p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-bold text-slate-100">Arbeitsfläche leeren?</div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Der aktuelle BPMN-Prozess wird entfernt. Nicht exportierte Änderungen gehen dabei verloren.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-800 hover:bg-zinc-700 text-slate-200 transition-colors"
              >
                Abbrechen
              </button>
              <button
                onClick={confirmReset}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-colors"
              >
                Leeren
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
