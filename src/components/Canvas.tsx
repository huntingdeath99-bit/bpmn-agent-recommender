'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useBPMStore, type BpmnModelerBridge } from '@/store/bpmStore';
import {
  AGENT_ARCHETYPE_EMOJI,
  TARGET_ARCHITECTURE_LABELS,
  TARGET_ARCHITECTURE_SHORT_LABELS,
  getExecutionModeInfo,
  type BuildingBlock,
} from '@/types/bpm';
import {
  KMU_MODDLE_DESCRIPTOR,
  defaultAttributesForSubType,
  extractGraphFromRegistry,
  isAnalyzableBpmnType,
  type BpmnConnectionLike,
  type BpmnElementLike,
} from '@/lib/bpmnAdapter';
import { ZoomIn, ZoomOut, Maximize2, Undo2, Redo2, Target, UserCheck } from 'lucide-react';

// Minimal typing for the bpmn-js Modeler & its internal DI services
interface BpmnModelerInstance {
  importXML: (xml: string) => Promise<{ warnings: unknown[] }>;
  saveXML: (options?: { format?: boolean }) => Promise<{ xml?: string }>;
  destroy: () => void;
  get: <T = unknown>(service: string) => T;
}

interface ElementRegistryService {
  getAll: () => Array<BpmnElementLike | BpmnConnectionLike>;
  get: (id: string) => BpmnElementLike | BpmnConnectionLike | undefined;
}

interface ModelingService {
  updateProperties: (element: unknown, props: Record<string, unknown>) => void;
  updateLabel: (element: unknown, newLabel: string) => void;
  removeElements: (elements: unknown[]) => void;
  createShape: (
    shape: unknown,
    position: { x: number; y: number },
    target: unknown
  ) => BpmnElementLike;
  appendShape: (
    source: unknown,
    shape: unknown,
    position: { x: number; y: number },
    target: unknown
  ) => BpmnElementLike;
}

interface ElementFactoryService {
  createShape: (attrs: Record<string, unknown>) => BpmnElementLike;
}

interface BpmnFactoryService {
  create: (type: string, attrs?: Record<string, unknown>) => Record<string, unknown>;
}

interface CanvasService {
  zoom: (level?: number | 'fit-viewport', center?: 'auto' | { x: number; y: number }) => number;
  getRootElement: () => BpmnElementLike;
  addMarker: (element: unknown, marker: string) => void;
  removeMarker: (element: unknown, marker: string) => void;
  viewbox: () => { x: number; y: number; width: number; height: number; scale: number };
}

interface OverlaysService {
  add: (
    element: string | unknown,
    type: string,
    overlay: {
      position: { top?: number; bottom?: number; left?: number; right?: number };
      html: HTMLElement | string;
      scale?: { min?: number; max?: number };
    }
  ) => string;
  remove: (filter: { type?: string } | string) => void;
}

interface EventBusService {
  on: (events: string | string[], callback: (event: Record<string, unknown>) => void) => void;
  off: (events: string | string[], callback: (event: Record<string, unknown>) => void) => void;
}

interface SelectionService {
  get: () => BpmnElementLike[];
  select: (element: unknown | unknown[]) => void;
  deselect: (element: unknown) => void;
}

interface CreateService {
  start: (event: MouseEvent | TouchEvent, shape: unknown) => void;
}

interface CommandStackService {
  canUndo: () => boolean;
  canRedo: () => boolean;
  undo: () => void;
  redo: () => void;
}

export default function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const modelerRef = useRef<BpmnModelerInstance | null>(null);

  const nodes = useBPMStore((s) => s.nodes);
  const isEvaluationMode = useBPMStore((s) => s.isEvaluationMode);
  const evaluationResult = useBPMStore((s) => s.evaluationResult);
  const panelOpen = useBPMStore((s) => s.executivePanelOpen);
  const selectedNodeId = useBPMStore((s) => s.selectedNodeId);

  const [ready, setReady] = useState(false);

  //Explicit height so the BPMN canvas always has concrete pixel bounds
  const heightClass = !isEvaluationMode
    ? 'h-[calc(100vh-3.5rem)]'
    : panelOpen
      ? 'h-[calc(100vh-25.5rem)]'
      : 'h-[calc(100vh-6.25rem)]';

  // ── 1. Mount bpmn-js Modeler once on client ──
  useEffect(() => {
    let cancelled = false;
    let instance: BpmnModelerInstance | null = null;
    let xmlSaveTimer: ReturnType<typeof setTimeout> | null = null;

    async function init() {
      if (!containerRef.current) return;
      const BpmnModelerModule = await import('bpmn-js/lib/Modeler');
      if (cancelled || !containerRef.current) return;

      const BpmnModeler = BpmnModelerModule.default;
      instance = new BpmnModeler({
        container: containerRef.current,
        moddleExtensions: {
          kmu: KMU_MODDLE_DESCRIPTOR,
        },
      }) as unknown as BpmnModelerInstance;

      modelerRef.current = instance;

      const elementRegistry = instance.get<ElementRegistryService>('elementRegistry');
      const modeling = instance.get<ModelingService>('modeling');
      const elementFactory = instance.get<ElementFactoryService>('elementFactory');
      const bpmnFactory = instance.get<BpmnFactoryService>('bpmnFactory');
      const canvas = instance.get<CanvasService>('canvas');
      const eventBus = instance.get<EventBusService>('eventBus');
      const selection = instance.get<SelectionService>('selection');
      const create = instance.get<CreateService>('create');
      const commandStack = instance.get<CommandStackService>('commandStack');

      const syncGraph = (includeXml = false) => {
        if (!instance) return;
        const all = elementRegistry.getAll();
        const { nodes: extractedNodes, edges: extractedEdges } = extractGraphFromRegistry(all);
        useBPMStore.getState().syncFromModeler(extractedNodes, extractedEdges);

        if (includeXml) {
          if (xmlSaveTimer) clearTimeout(xmlSaveTimer);
          xmlSaveTimer = setTimeout(() => {
            if (!instance) return;
            void instance.saveXML({ format: true }).then(({ xml }) => {
              if (xml) useBPMStore.getState().setBpmnXml(xml);
            });
          }, 250);
        }
      };

      const buildBpmnShapeForBlock = (block: BuildingBlock): BpmnElementLike => {
        const boProps: Record<string, unknown> = {
          name: block.label,
          subType: block.subType,
          dataStructure: block.defaultAttributes.dataStructure,
          frequencyPerDay: block.defaultAttributes.frequencyPerDay,
          durationMinutes: block.defaultAttributes.durationMinutes,
          hourlyRateEur: block.defaultAttributes.hourlyRateEur,
          errorTolerance: block.defaultAttributes.errorTolerance,
          apiAvailability: block.defaultAttributes.apiAvailability,
          dataSensitivity: block.defaultAttributes.dataSensitivity,
          determinismLevel: block.defaultAttributes.determinismLevel,
          knowledgeIntensity: block.defaultAttributes.knowledgeIntensity,
          taskComplexity: block.defaultAttributes.taskComplexity,
          empathyRequirement: block.defaultAttributes.empathyRequirement,
          slaMode: block.defaultAttributes.slaMode,
        };
        const bo = bpmnFactory.create(block.bpmnType, boProps);
        if (block.eventDefinitionType) {
          const evDef = bpmnFactory.create(block.eventDefinitionType);
          bo.eventDefinitions = [evDef];
        }
        const isTask = block.bpmnType.endsWith('Task');
        return elementFactory.createShape({
          type: block.bpmnType,
          businessObject: bo,
          ...(isTask ? { width: 150, height: 80 } : {}),
        });
      };

      const findPlacementTarget = (): {
        parent: BpmnElementLike;
        sourceShape: BpmnElementLike | null;
        position: { x: number; y: number };
      } => {
        const root = canvas.getRootElement();
        const all = elementRegistry.getAll().filter((el) => !('waypoints' in el)) as BpmnElementLike[];
        const participant = all.find((el) => el.type === 'bpmn:Participant');
        const parent = participant ?? root;

        const currentSelectedId = useBPMStore.getState().selectedNodeId;
        const selectedShape = currentSelectedId
          ? (elementRegistry.get(currentSelectedId) as BpmnElementLike | undefined)
          : undefined;

        const analyzableShapes = all.filter((el) => isAnalyzableBpmnType(el.type));
        const rightmost = analyzableShapes.reduce<BpmnElementLike | null>(
          (acc, el) => (!acc || el.x + el.width > acc.x + acc.width ? el : acc),
          null
        );

        const anchor = selectedShape && isAnalyzableBpmnType(selectedShape.type) ? selectedShape : rightmost;
        if (anchor) {
          return {
            parent,
            sourceShape: anchor,
            position: {
              x: anchor.x + anchor.width + 135,
              y: anchor.y + anchor.height / 2,
            },
          };
        }

        const vb = canvas.viewbox();
        return {
          parent,
          sourceShape: null,
          position: {
            x: Math.round(vb.x + vb.width / 3),
            y: Math.round(vb.y + vb.height / 2),
          },
        };
      };

      const bridge: BpmnModelerBridge = {
        importXml: async (xml: string) => {
          if (!instance) return { ok: false, error: 'Modeler nicht bereit.' };
          try {
            await instance.importXML(xml);
            canvas.zoom('fit-viewport', 'auto');
            syncGraph(true);
            return { ok: true };
          } catch (err) {
            return {
              ok: false,
              error: err instanceof Error ? err.message : 'BPMN 2.0 XML konnte nicht geladen werden.',
            };
          }
        },
        saveXml: async () => {
          if (!instance) return useBPMStore.getState().bpmnXml;
          const { xml } = await instance.saveXML({ format: true });
          return xml ?? useBPMStore.getState().bpmnXml;
        },
        updateNodeLabel: (nodeId, label) => {
          const el = elementRegistry.get(nodeId);
          if (!el) return;
          modeling.updateLabel(el, label);
        },
        updateNodeSubType: (nodeId, subType, applyDefaults = false) => {
          const el = elementRegistry.get(nodeId);
          if (!el) return;
          if (applyDefaults) {
            const d = defaultAttributesForSubType(subType);
            modeling.updateProperties(el, {
              subType,
              dataStructure: d.dataStructure,
              frequencyPerDay: d.frequencyPerDay,
              durationMinutes: d.durationMinutes,
              hourlyRateEur: d.hourlyRateEur,
              errorTolerance: d.errorTolerance,
              apiAvailability: d.apiAvailability,
              dataSensitivity: d.dataSensitivity,
              determinismLevel: d.determinismLevel,
              knowledgeIntensity: d.knowledgeIntensity,
              taskComplexity: d.taskComplexity,
              empathyRequirement: d.empathyRequirement,
              slaMode: d.slaMode,
            });
          } else {
            modeling.updateProperties(el, { subType });
          }
        },
        updateNodeAttributes: (nodeId, attrs) => {
          const el = elementRegistry.get(nodeId);
          if (!el) return;
          modeling.updateProperties(el, { ...attrs });
        },
        addBuildingBlock: (block) => {
          const shape = buildBpmnShapeForBlock(block);
          const { parent, sourceShape, position } = findPlacementTarget();
          let created: BpmnElementLike;
          if (
            sourceShape &&
            sourceShape.type !== 'bpmn:EndEvent' &&
            sourceShape.type !== 'bpmn:DataStoreReference' &&
            block.bpmnType !== 'bpmn:StartEvent' &&
            block.bpmnType !== 'bpmn:DataStoreReference'
          ) {
            try {
              created = modeling.appendShape(sourceShape, shape, position, parent);
            } catch {
              created = modeling.createShape(shape, position, parent);
            }
          } else {
            created = modeling.createShape(shape, position, parent);
          }
          if (created) {
            selection.select(created);
            useBPMStore.getState().setSelectedNodeId(created.id);
          }
        },
        startDragBlock: (event, block) => {
          const shape = buildBpmnShapeForBlock(block);
          create.start(event, shape);
        },
        removeNode: (nodeId) => {
          const el = elementRegistry.get(nodeId);
          if (!el) return;
          modeling.removeElements([el]);
        },
        selectNode: (nodeId) => {
          if (!nodeId) {
            selection.select([]);
            return;
          }
          const el = elementRegistry.get(nodeId);
          if (el) selection.select(el);
        },
        zoomIn: () => {
          const current = canvas.zoom();
          canvas.zoom(Math.min(2.5, Number((current * 1.2).toFixed(2))));
        },
        zoomOut: () => {
          const current = canvas.zoom();
          canvas.zoom(Math.max(0.25, Number((current / 1.2).toFixed(2))));
        },
        fitViewport: () => {
          canvas.zoom('fit-viewport', 'auto');
        },
        undo: () => {
          if (commandStack.canUndo()) commandStack.undo();
        },
        redo: () => {
          if (commandStack.canRedo()) commandStack.redo();
        },
      };

      useBPMStore.getState().setModelerBridge(bridge);

      // Listen to diagram mutations and selection changes
      eventBus.on('commandStack.changed', () => {
        syncGraph(true);
      });

      eventBus.on('selection.changed', (e) => {
        const newSelection = (e.newSelection as BpmnElementLike[] | undefined) ?? [];
        const picked = newSelection.find((el) => isAnalyzableBpmnType(el.type));
        useBPMStore.getState().setSelectedNodeId(picked ? picked.id : null);
      });

      // Load initial XML from store
      const initialXml = useBPMStore.getState().bpmnXml;
      await bridge.importXml(initialXml);
      if (!cancelled) setReady(true);
    }

    void init();

    return () => {
      cancelled = true;
      if (xmlSaveTimer) clearTimeout(xmlSaveTimer);
      useBPMStore.getState().setModelerBridge(null);
      if (instance) {
        instance.destroy();
        modelerRef.current = null;
      }
    };
  }, []);

  // ── 2. Render BPMN Overlays (KPI pills + Evaluation Agent Badges + HITL Gates) ──
  useEffect(() => {
    const instance = modelerRef.current;
    if (!instance || !ready) return;

    const overlays = instance.get<OverlaysService>('overlays');
    const elementRegistry = instance.get<ElementRegistryService>('elementRegistry');
    const canvas = instance.get<CanvasService>('canvas');

    overlays.remove({ type: 'kmu-label' });
    overlays.remove({ type: 'kmu-badge' });
    overlays.remove({ type: 'kmu-agent' });
    overlays.remove({ type: 'kmu-hitl' });

    const allShapes = elementRegistry.getAll().filter((el) => !('waypoints' in el)) as BpmnElementLike[];
    const allMarkers = [
      'kmu-border-actor_human',
      'kmu-border-actor_software',
      'kmu-border-actor_ai',
      'kmu-border-actor_hybrid',
      'kmu-task-padded-label',
    ];
    for (const shape of allShapes) {
      for (const m of allMarkers) {
        canvas.removeMarker(shape, m);
      }
    }

    // Per-node border color (Mensch vs. Maschine/Software vs. KI) + padded truncated label + KPI pill + Agent Badge
    for (const node of nodes) {
      const shape = elementRegistry.get(node.id) as BpmnElementLike | undefined;
      if (!shape) continue;

      const { attributes, label: stepLabel } = node.data;
      const rec = isEvaluationMode ? evaluationResult?.nodeRecommendations[node.id] : undefined;
      const execInfo = getExecutionModeInfo(node, rec);
      const isTask = node.bpmnType.endsWith('Task') || node.bpmnType === 'bpmn:SubProcess';

      // Colored border on the official BPMN shape indicates Human vs. Machine/Software vs. AI
      canvas.addMarker(shape, `kmu-border-${execInfo.borderKind}`);

      // For Task boxes: replace the raw SVG text with a strictly padded, ellipsis-truncated HTML label inside the box
      if (isTask) {
        canvas.addMarker(shape, 'kmu-task-padded-label');
        const boxW = Math.max(100, shape.width ?? 150);
        const boxH = Math.max(60, shape.height ?? 80);

        const labelBoxEl = document.createElement('div');
        labelBoxEl.className = 'kmu-overlay-task-label';
        labelBoxEl.style.width = `${boxW}px`;
        labelBoxEl.style.height = `${boxH}px`;
        labelBoxEl.title = stepLabel;

        const spanEl = document.createElement('span');
        spanEl.className = 'kmu-overlay-task-label-text';
        spanEl.textContent = stepLabel;
        labelBoxEl.appendChild(spanEl);

        try {
          overlays.add(node.id, 'kmu-label', {
            position: { top: 0, left: 0 },
            html: labelBoxEl,
          });
        } catch {
          // Ignore
        }

        // Compact KPI pill fitted within the width of the Task box (scales 1:1 with the box)
        const kpiEl = document.createElement('div');
        kpiEl.className = 'kmu-overlay-kpi';
        kpiEl.style.maxWidth = `${boxW}px`;
        kpiEl.innerHTML = `<span class="kmu-dot" style="background:${execInfo.color}"></span><span class="kmu-kpi-text">${attributes.frequencyPerDay}×/Tag · ${attributes.durationMinutes}m</span>`;

        try {
          overlays.add(node.id, 'kmu-badge', {
            position: { top: -24, left: 0 },
            html: kpiEl,
          });
        } catch {
          // Ignore if element isn't visible yet
        }
      }

      // In Evaluation Mode: show concise Target Architecture + Agency Badge below Tasks & Gateways
      if (isEvaluationMode && rec && (isTask || node.bpmnType.endsWith('Gateway'))) {
        const emoji =
          rec.targetArchitecture === 'only_human'
            ? '👤'
            : rec.targetArchitecture === 'bpms_classic'
              ? '⚙️'
              : rec.targetArchitecture === 'rpa'
                ? '🖥️'
                : AGENT_ARCHETYPE_EMOJI[rec.agentArchetype];
        const shortLabel = TARGET_ARCHITECTURE_SHORT_LABELS[rec.targetArchitecture];
        const fullLabel = TARGET_ARCHITECTURE_LABELS[rec.targetArchitecture];
        const agencyTag =
          rec.humanAgencyLevel !== 'N/A' && rec.humanAgencyLevel !== 'HUMAN_ONLY'
            ? ` ${rec.humanAgencyLevel}`
            : '';
        const warnTag = rec.bottleneckRelocationWarning ? ' ⚠' : '';
        const maxBadgeW = isTask ? Math.max(130, shape.width ?? 150) : 145;

        const badgeEl = document.createElement('div');
        badgeEl.className = 'kmu-overlay-agent';
        badgeEl.style.backgroundColor = execInfo.color;
        badgeEl.style.maxWidth = `${maxBadgeW}px`;
        badgeEl.title = `${fullLabel} (${rec.humanAgencyLevel}) — WSM-Fit: ${rec.automationFitScore}%`;
        badgeEl.innerHTML = `
          <span class="kmu-agent-emoji">${emoji}</span>
          <span class="kmu-agent-name">${shortLabel}${agencyTag}${warnTag}</span>
          ${rec.targetArchitecture !== 'only_human' ? `<span class="kmu-agent-score">${rec.automationFitScore}%</span>` : ''}
        `;
        badgeEl.addEventListener('click', (ev) => {
          ev.stopPropagation();
          useBPMStore.getState().modelerBridge?.selectNode(node.id);
          useBPMStore.getState().setSelectedNodeId(node.id);
        });

        try {
          overlays.add(node.id, 'kmu-agent', {
            position: { bottom: -6, left: 0 },
            html: badgeEl,
          });
        } catch {
          // Ignore
        }
      }
    }

    // Ensure diagram-js outer overlay wrappers for label & KPI badge NEVER intercept mouse clicks
    if (containerRef.current) {
      containerRef.current
        .querySelectorAll<HTMLElement>('.djs-overlay-kmu-label, .djs-overlay-kmu-badge')
        .forEach((wrapper) => {
          wrapper.style.pointerEvents = 'none';
        });
    }
  }, [nodes, isEvaluationMode, evaluationResult, ready]);

  // Re-fit when evaluation drawer toggles height
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      modelerRef.current?.get<CanvasService>('canvas').zoom('fit-viewport', 'auto');
    }, 60);
    return () => clearTimeout(t);
  }, [isEvaluationMode, panelOpen, ready]);

  const bridge = useBPMStore((s) => s.modelerBridge);

  return (
    <div className={`${heightClass} w-full relative bg-slate-50 dark:bg-zinc-950 select-none`}>
      {/* Official BPMN 2.0 Canvas Container */}
      <div ref={containerRef} className="w-full h-full bpmn-canvas-container" />

      {/* Top Overlay Banner: Supervisor-Orchestrator in Evaluation Mode */}
      {isEvaluationMode && evaluationResult?.orchestrator && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
          <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-xl border-2 border-pink-500 bg-white/95 dark:bg-zinc-900/95 backdrop-blur shadow-xl text-xs">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-pink-500 to-purple-600 text-white flex items-center justify-center flex-shrink-0">
              <Target size={15} />
            </div>
            <div>
              <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <span>🎯 {evaluationResult.orchestrator.label}</span>
                <span className="px-1.5 py-0.5 text-[10px] rounded bg-pink-100 dark:bg-pink-950 text-pink-700 dark:text-pink-300 font-semibold whitespace-nowrap">
                  Steuert {evaluationResult.orchestrator.workerAgentIds.length} spezialisierte Agenten
                </span>
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                Koordiniert Delegation, Routing und HITL-Freigaben über dem BPMN-Prozess
              </div>
            </div>
            {evaluationResult.hitlGates.length > 0 && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-semibold whitespace-nowrap">
                <UserCheck size={12} />
                {evaluationResult.hitlGates.length} HITL-Gate(s)
              </div>
            )}
          </div>
        </div>
      )}

      {/* Empty state hint */}
      {ready && nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
          <div className="text-center px-8 py-6 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-zinc-700 shadow-lg max-w-md">
            <div className="text-3xl mb-2">📐</div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1.5">
              BPMN 2.0 Prozess modellieren
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Nutzen Sie die <strong>offizielle BPMN 2.0 Werkzeugleiste</strong> links auf der Arbeitsfläche, die{' '}
              <strong>Prozess-Bausteine</strong> in der linken Seitenleiste oder laden Sie oben eine{' '}
              <strong>KMU-Vorlage</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Bottom-Right BPMN Viewport & History Controls */}
      <div className="absolute bottom-4 right-4 z-20 flex items-center gap-1 bg-slate-900/92 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-xl p-1">
        <button
          onClick={() => bridge?.undo()}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 transition-colors"
          title="Rückgängig (Ctrl/Cmd + Z)"
        >
          <Undo2 size={15} />
        </button>
        <button
          onClick={() => bridge?.redo()}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 transition-colors"
          title="Wiederholen (Ctrl/Cmd + Y)"
        >
          <Redo2 size={15} />
        </button>
        <div className="w-px h-4 bg-slate-700 mx-0.5" />
        <button
          onClick={() => bridge?.zoomIn()}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 transition-colors"
          title="Vergrößern"
        >
          <ZoomIn size={15} />
        </button>
        <button
          onClick={() => bridge?.zoomOut()}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 transition-colors"
          title="Verkleinern"
        >
          <ZoomOut size={15} />
        </button>
        <button
          onClick={() => bridge?.fitViewport()}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 transition-colors"
          title="Diagramm einpassen"
        >
          <Maximize2 size={15} />
        </button>
      </div>

      {/* Bottom-Left Border Color Legend (Mensch vs. Maschine / Software vs. KI) */}
      <div className="pointer-events-none absolute bottom-4 left-20 right-56 z-10 hidden md:flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2 rounded-xl bg-slate-900/92 backdrop-blur-md border border-slate-700/80 text-[10.5px] text-slate-200 shadow-xl w-fit max-w-[calc(100%-19rem)]">
        <span className="font-bold text-white whitespace-nowrap">Farbe &amp; Rahmen = Akteur:</span>
        <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
          <span className="w-3.5 h-3.5 shrink-0 rounded border-2 border-blue-500 bg-blue-950 inline-block shadow-[0_0_6px_rgba(59,130,246,0.5)]" />
          👤 Mensch (Manuell)
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
          <span className="w-3.5 h-3.5 shrink-0 rounded border-2 border-emerald-500 bg-emerald-950 inline-block shadow-[0_0_6px_rgba(16,185,129,0.5)]" />
          ⚙️ Maschine / Software
        </span>
        {isEvaluationMode && (
          <>
            <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
              <span className="w-3.5 h-3.5 shrink-0 rounded border-2 border-purple-500 bg-purple-950 inline-block shadow-[0_0_8px_rgba(168,85,247,0.65)]" />
              🤖 KI-Agent (Autonom)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
              <span className="w-3.5 h-3.5 shrink-0 rounded border-2 border-amber-500 bg-amber-950 inline-block shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
              🤝 Mensch + KI (Freigabe)
            </span>
          </>
        )}
        {selectedNodeId && (
          <span className="text-blue-400 font-semibold whitespace-nowrap">
            • Doppelklick = Text · Schraubenschlüssel = BPMN-Typ
          </span>
        )}
      </div>
    </div>
  );
}
