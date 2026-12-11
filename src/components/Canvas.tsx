'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useBPMStore, type BpmnModelerBridge } from '@/store/bpmStore';
import {
  AGENT_ARCHETYPE_EMOJI,
  TARGET_ARCHITECTURE_LABELS,
  TARGET_ARCHITECTURE_SHORT_LABELS,
  getExecutionModeInfo,
} from '@/types/bpm';
import {
  KMU_MODDLE_DESCRIPTOR,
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
  resizeShape: (
    shape: unknown,
    newBounds: { x: number; y: number; width: number; height: number }
  ) => void;
}

interface TextRendererService {
  getDimensions: (
    text: string,
    options?: {
      box?: { width: number; height: number };
      align?: string;
      padding?: number;
    }
  ) => { width: number; height: number };
}

interface CanvasViewbox {
  x: number;
  y: number;
  width: number;
  height: number;
  scale?: number;
  inner?: { x: number; y: number; width: number; height: number };
  outer?: { width: number; height: number };
}

interface CanvasService {
  zoom: (level?: number | 'fit-viewport', center?: 'auto' | { x: number; y: number }) => number;
  getRootElement: () => BpmnElementLike;
  addMarker: (element: unknown, marker: string) => void;
  removeMarker: (element: unknown, marker: string) => void;
  viewbox: (box?: { x: number; y: number; width: number; height: number }) => CanvasViewbox;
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
  on: {
    (events: string | string[], callback: (event: Record<string, unknown>) => unknown): void;
    (
      events: string | string[],
      priority: number,
      callback: (event: Record<string, unknown>) => unknown
    ): void;
  };
  off: (events: string | string[], callback: (event: Record<string, unknown>) => unknown) => void;
}

interface SelectionService {
  get: () => BpmnElementLike[];
  select: (element: unknown | unknown[]) => void;
  deselect: (element: unknown) => void;
}

interface CommandStackService {
  canUndo: () => boolean;
  canRedo: () => boolean;
  undo: () => void;
  redo: () => void;
}

interface PopupMenuService {
  registerProvider: (
    id: string,
    priority: number,
    provider: {
      getPopupMenuEntries: (
        target: BpmnElementLike
      ) => (entries: Record<string, unknown>) => Record<string, unknown>;
    }
  ) => void;
}

interface BpmnReplaceService {
  replaceElement: (element: unknown, newElementData: Record<string, unknown>) => unknown;
}

interface PaletteService {
  registerProvider: (
    priority: number,
    provider: {
      getPaletteEntries: () => (entries: Record<string, unknown>) => Record<string, unknown>;
    }
  ) => void;
}

export default function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const modelerRef = useRef<BpmnModelerInstance | null>(null);

  const nodes = useBPMStore((s) => s.nodes);
  const isEvaluationMode = useBPMStore((s) => s.isEvaluationMode);
  const evaluationResult = useBPMStore((s) => s.evaluationResult);
  const panelOpen = useBPMStore((s) => s.executivePanelOpen);
  const selectedNodeId = useBPMStore((s) => s.selectedNodeId);
  const highlightedNodeIds = useBPMStore((s) => s.highlightedNodeIds);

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
      const canvas = instance.get<CanvasService>('canvas');
      const eventBus = instance.get<EventBusService>('eventBus');
      const selection = instance.get<SelectionService>('selection');
      const commandStack = instance.get<CommandStackService>('commandStack');
      const popupMenu = instance.get<PopupMenuService>('popupMenu');
      const bpmnReplace = instance.get<BpmnReplaceService>('bpmnReplace');
      const palette = instance.get<PaletteService>('palette');
      const textRenderer = instance.get<TextRendererService>('textRenderer');

      // Remove Sub-Process creation from the left BPMN palette
      palette.registerProvider(500, {
        getPaletteEntries() {
          return (entries) => {
            delete entries['create.subprocess-expanded'];
            return entries;
          };
        },
      });

      // Remove Complex Gateway & Sub-Process / Call-Activity options from the replace menu (wrench icon)
      const removedReplaceEntries = [
        'replace-with-complex-gateway',
        'replace-with-call-activity',
        'replace-with-collapsed-subprocess',
        'replace-with-expanded-subprocess',
        'replace-with-collapsed-ad-hoc-subprocess',
        'replace-with-ad-hoc-subprocess',
        'replace-with-subprocess',
        'replace-with-event-subprocess',
        'replace-with-transaction',
      ];
      popupMenu.registerProvider('bpmn-replace', 500, {
        getPopupMenuEntries(target) {
          return (entries) => {
            for (const key of removedReplaceEntries) {
              delete entries[key];
            }
            for (const key of [
              'replace-with-none-intermediate-throwing',
              'replace-with-none-intermediate-throw',
            ]) {
              const entry = entries[key] as { label?: string } | undefined;
              if (entry && entry.label === 'Intermediate throw event') {
                entries[key] = { ...entry, label: 'Intermediate event' };
              }
            }

            const evDefType = target?.businessObject?.eventDefinitions?.[0]?.$type;
            const isNonBoundaryEvent =
              target?.type === 'bpmn:StartEvent' ||
              target?.type === 'bpmn:IntermediateCatchEvent' ||
              target?.type === 'bpmn:IntermediateThrowEvent' ||
              target?.type === 'bpmn:EndEvent';

            const ensureEventOption = (
              key: string,
              label: string,
              className: string,
              type: string,
              eventDefinitionType: string
            ) => {
              if (target?.type === type && evDefType === eventDefinitionType) return;
              if (entries[key]) return;
              entries[key] = {
                label,
                className,
                action: () =>
                  bpmnReplace.replaceElement(target, {
                    type,
                    eventDefinitionType,
                  }),
              };
            };

            // Ensure Message, Signal & Error all consistently expose both Start and End events
            if (isNonBoundaryEvent) {
              ensureEventOption(
                'replace-with-message-start',
                'Message start event',
                'bpmn-icon-start-event-message',
                'bpmn:StartEvent',
                'bpmn:MessageEventDefinition'
              );
              ensureEventOption(
                'replace-with-message-end',
                'Message end event',
                'bpmn-icon-end-event-message',
                'bpmn:EndEvent',
                'bpmn:MessageEventDefinition'
              );
              ensureEventOption(
                'replace-with-signal-start',
                'Signal start event',
                'bpmn-icon-start-event-signal',
                'bpmn:StartEvent',
                'bpmn:SignalEventDefinition'
              );
              ensureEventOption(
                'replace-with-signal-end',
                'Signal end event',
                'bpmn-icon-end-event-signal',
                'bpmn:EndEvent',
                'bpmn:SignalEventDefinition'
              );
              ensureEventOption(
                'replace-with-error-start',
                'Error start event',
                'bpmn-icon-start-event-error',
                'bpmn:StartEvent',
                'bpmn:ErrorEventDefinition'
              );
              ensureEventOption(
                'replace-with-error-end',
                'Error end event',
                'bpmn-icon-end-event-error',
                'bpmn:EndEvent',
                'bpmn:ErrorEventDefinition'
              );
            }

            // Add Error intermediate catch / throw events to freestanding Intermediate Events
            if (
              target?.type === 'bpmn:IntermediateCatchEvent' ||
              target?.type === 'bpmn:IntermediateThrowEvent'
            ) {
              ensureEventOption(
                'replace-with-error-intermediate-catch',
                'Error intermediate catch event',
                'bpmn-icon-intermediate-event-catch-error',
                'bpmn:IntermediateCatchEvent',
                'bpmn:ErrorEventDefinition'
              );
              ensureEventOption(
                'replace-with-error-intermediate-throw',
                'Error intermediate throw event',
                'bpmn-icon-intermediate-event-catch-error',
                'bpmn:IntermediateThrowEvent',
                'bpmn:ErrorEventDefinition'
              );
            }

            return entries;
          };
        },
      });

      // Allow resizing all rectangular BPMN tasks & call activities via drag handles.
      // Note: BpmnReplace may pass a Moddle businessObject (with `$type` instead of `type`)
      // into `shape.resize` rule checks, so read `type` / `businessObject.$type` / `$type` safely.
      const isResizableTask = (shape?: BpmnElementLike & { $type?: string }) => {
        if (!shape || shape.labelTarget) return false;
        const elementType = shape.type ?? shape.businessObject?.$type ?? shape.$type ?? '';
        return elementType.endsWith('Task') || elementType === 'bpmn:CallActivity';
      };

      eventBus.on('resize.start', 1500, (event) => {
        const ctx = event.context as
          | { shape?: BpmnElementLike; minDimensions?: { width: number; height: number } }
          | undefined;
        if (!ctx?.shape || !isResizableTask(ctx.shape)) return;
        ctx.minDimensions = { width: 100, height: 64 };
      });

      eventBus.on('commandStack.shape.resize.canExecute', 1500, (event) => {
        const ctx = event.context as
          | {
              shape?: BpmnElementLike;
              newBounds?: { x: number; y: number; width: number; height: number };
            }
          | undefined;
        if (!ctx?.shape || !isResizableTask(ctx.shape)) return;
        if (!ctx.newBounds) return true;
        return ctx.newBounds.width >= 100 && ctx.newBounds.height >= 64;
      });

      // Auto-expand rectangular tasks cleanly when edited labels exceed their current bounds
      eventBus.on('commandStack.element.updateLabel.postExecute', (event) => {
        const ctx = event.context as
          | { element?: BpmnElementLike; newLabel?: string }
          | undefined;
        const shape = ctx?.element;
        const label = (ctx?.newLabel ?? shape?.businessObject?.name ?? '').trim();
        if (!shape || !label || !isResizableTask(shape)) return;

        const padding = 7;
        const verticalMargin = 22; // reserve top space for task-type icon + balanced padding
        const measure = (width: number, height: number) =>
          textRenderer.getDimensions(label, {
            box: { width, height },
            align: 'center-middle',
            padding,
          });

        const currentDims = measure(shape.width, shape.height);
        const fitsCurrent =
          currentDims.width <= shape.width - padding * 2 &&
          currentDims.height <= shape.height - verticalMargin;
        if (fitsCurrent) return;

        // Grow width first (up to 260px, or wider if a single long word needs it)
        let targetWidth = shape.width;
        const maxPreferredWidth = Math.max(shape.width, 260);
        let dims = currentDims;

        while (
          targetWidth < maxPreferredWidth &&
          (dims.width > targetWidth - padding * 2 || dims.height > shape.height - verticalMargin)
        ) {
          targetWidth = Math.min(maxPreferredWidth, targetWidth + 16);
          dims = measure(targetWidth, shape.height);
        }

        if (dims.width > targetWidth - padding * 2) {
          targetWidth = Math.min(340, Math.ceil(dims.width + padding * 2 + 12));
          dims = measure(targetWidth, shape.height);
        }

        // If text still wraps taller than the box, expand height as well
        const targetHeight = Math.max(
          shape.height,
          dims.height > shape.height - verticalMargin
            ? Math.ceil(dims.height + verticalMargin + 4)
            : shape.height
        );

        if (targetWidth === shape.width && targetHeight === shape.height) return;

        const dw = targetWidth - shape.width;
        const dh = targetHeight - shape.height;
        modeling.resizeShape(shape, {
          x: Math.round(shape.x - dw / 2),
          y: Math.round(shape.y - dh / 2),
          width: targetWidth,
          height: targetHeight,
        });
      });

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

      const fitViewportWithPadding = () => {
        canvas.zoom('fit-viewport', 'auto');
        const vb = canvas.viewbox();
        if (!vb?.outer || !vb?.inner || vb.inner.width <= 0 || vb.inner.height <= 0) return;

        // Keep diagram clear of the floating left BPMN palette (~64px) and bottom controls (~54px)
        const padLeft = 86;
        const padRight = 28;
        const padTop = 36;
        const padBottom = 60;
        const availW = Math.max(200, vb.outer.width - padLeft - padRight);
        const availH = Math.max(160, vb.outer.height - padTop - padBottom);
        const scale = Math.min(1.15, availW / vb.inner.width, availH / vb.inner.height);
        const scaledW = vb.inner.width * scale;
        const scaledH = vb.inner.height * scale;
        const extraX = Math.max(0, (availW - scaledW) / 2);
        const extraY = Math.max(0, (availH - scaledH) / 2);

        canvas.viewbox({
          x: vb.inner.x - (padLeft + extraX) / scale,
          y: vb.inner.y - (padTop + extraY) / scale,
          width: vb.outer.width / scale,
          height: vb.outer.height / scale,
        });
      };

      const bridge: BpmnModelerBridge = {
        importXml: async (xml: string) => {
          if (!instance) return { ok: false, error: 'Modeler nicht bereit.' };
          try {
            await instance.importXML(xml);
            fitViewportWithPadding();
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
        updateNodeAttributes: (nodeId, attrs) => {
          const el = elementRegistry.get(nodeId);
          if (!el) return;
          modeling.updateProperties(el, { ...attrs });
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
          fitViewportWithPadding();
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

  // ── 3. Toggle pulsing highlight marker when hovering triggered Gates (R1–R7) ──
  useEffect(() => {
    const instance = modelerRef.current;
    if (!instance || !ready) return;

    const elementRegistry = instance.get<ElementRegistryService>('elementRegistry');
    const canvas = instance.get<CanvasService>('canvas');
    const highlightedSet = new Set(highlightedNodeIds);

    for (const el of elementRegistry.getAll()) {
      if ('waypoints' in el) continue;
      const shape = el as BpmnElementLike;
      if (highlightedSet.has(shape.id)) {
        canvas.addMarker(shape, 'kmu-gate-highlight');
      } else {
        canvas.removeMarker(shape, 'kmu-gate-highlight');
      }
    }
  }, [highlightedNodeIds, ready, nodes, isEvaluationMode]);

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
                Koordiniert Delegation, Routing und Human-in-the-Loop-Freigaben über dem BPMN-Prozess
              </div>
            </div>
            {evaluationResult.hitlGates.length > 0 && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-semibold whitespace-nowrap">
                <UserCheck size={12} />
                {evaluationResult.hitlGates.length} Human-in-the-Loop-Gate(s)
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
              Nutzen Sie die <strong>offizielle BPMN 2.0 Werkzeugleiste</strong> links auf der Arbeitsfläche oder laden
              Sie oben eine <strong>KMU-Vorlage</strong>.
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
