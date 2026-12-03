'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  BPMFlowNode,
  BPMNodeAttributes,
  BuildingBlock,
  NodeSubType,
  ProcessEdge,
  SystemEvaluationResult,
} from '@/types/bpm';
import { SUBTYPE_CATEGORY } from '@/types/bpm';
import { defaultAttributesForSubType } from '@/lib/bpmnAdapter';
import { evaluateSystem } from '@/lib/recommenderEngine';
import { EMPTY_BPMN_XML, PROCESS_PRESETS } from '@/data/presets';

/** Bridge interface exposed by the active bpmn-js Modeler instance in Canvas.tsx */
export interface BpmnModelerBridge {
  importXml: (xml: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  saveXml: () => Promise<string>;
  updateNodeLabel: (nodeId: string, label: string) => void;
  updateNodeSubType: (nodeId: string, subType: NodeSubType, applyDefaults?: boolean) => void;
  updateNodeAttributes: (nodeId: string, attrs: Partial<BPMNodeAttributes>) => void;
  addBuildingBlock: (block: BuildingBlock) => void;
  startDragBlock: (event: MouseEvent | TouchEvent, block: BuildingBlock) => void;
  removeNode: (nodeId: string) => void;
  selectNode: (nodeId: string | null) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  fitViewport: () => void;
  undo: () => void;
  redo: () => void;
}

interface BPMStore {
  // Persisted BPMN 2.0 XML document
  bpmnXml: string;
  setBpmnXml: (xml: string) => void;

  // Extracted graph state (kept in sync with the live bpmn-js canvas)
  nodes: BPMFlowNode[];
  edges: ProcessEdge[];
  syncFromModeler: (nodes: BPMFlowNode[], edges: ProcessEdge[], xml?: string) => void;

  // Active modeler bridge
  modelerBridge: BpmnModelerBridge | null;
  setModelerBridge: (bridge: BpmnModelerBridge | null) => void;

  // Node mutations (delegated to bpmn-js modeling service so undo/redo & XML export stay in sync)
  updateNodeLabel: (nodeId: string, label: string) => void;
  updateNodeSubType: (nodeId: string, subType: NodeSubType, applyDefaults?: boolean) => void;
  updateNodeAttributes: (nodeId: string, attrs: Partial<BPMNodeAttributes>) => void;
  addBuildingBlock: (block: BuildingBlock) => void;
  removeNode: (nodeId: string) => void;

  // Selection
  selectedNodeId: string | null;
  setSelectedNodeId: (id: string | null) => void;

  // Evaluation mode
  isEvaluationMode: boolean;
  evaluationResult: SystemEvaluationResult | null;
  runEvaluation: () => void;
  clearEvaluation: () => void;
  toggleEvaluationMode: () => void;

  // Executive panel (bottom drawer in evaluation mode)
  executivePanelOpen: boolean;
  setExecutivePanelOpen: (open: boolean) => void;

  // Presets & Export (.bpmn XML)
  loadPresetXml: (bpmnXml: string) => Promise<void>;
  resetCanvas: () => Promise<void>;
  exportBpmnXml: () => Promise<string>;
}

const stripRecommendations = (nodes: BPMFlowNode[]): BPMFlowNode[] =>
  nodes.map((n) => {
    const data = { ...n.data };
    delete data.agentRecommendation;
    return { ...n, data };
  });

function evaluate(nodes: BPMFlowNode[], edges: ProcessEdge[]) {
  const result = evaluateSystem(nodes, edges);
  const updatedNodes = nodes.map((n) => ({
    ...n,
    data: { ...n.data, agentRecommendation: result.nodeRecommendations[n.id] },
  }));
  return { nodes: updatedNodes, evaluationResult: result };
}

const EMPTY_EVAL = {
  isEvaluationMode: false,
  evaluationResult: null,
};

export const useBPMStore = create<BPMStore>()(
  persist(
    (set, get) => ({
      bpmnXml: PROCESS_PRESETS[0].bpmnXml,
      nodes: [],
      edges: [],
      modelerBridge: null,
      selectedNodeId: null,
      executivePanelOpen: true,
      ...EMPTY_EVAL,

      setBpmnXml: (bpmnXml) => set({ bpmnXml }),
      setModelerBridge: (modelerBridge) => set({ modelerBridge }),
      setExecutivePanelOpen: (open) => set({ executivePanelOpen: open }),

      syncFromModeler: (rawNodes, edges, xml) => {
        const { isEvaluationMode, selectedNodeId } = get();
        const nodeIds = new Set(rawNodes.map((n) => n.id));
        const nextSelected = selectedNodeId && nodeIds.has(selectedNodeId) ? selectedNodeId : null;

        if (isEvaluationMode) {
          const evaluated = evaluate(rawNodes, edges);
          set({
            ...evaluated,
            edges,
            selectedNodeId: nextSelected,
            ...(xml !== undefined ? { bpmnXml: xml } : {}),
          });
        } else {
          set({
            nodes: rawNodes,
            edges,
            selectedNodeId: nextSelected,
            ...(xml !== undefined ? { bpmnXml: xml } : {}),
          });
        }
      },

      updateNodeLabel: (nodeId, label) => {
        const bridge = get().modelerBridge;
        if (bridge) {
          bridge.updateNodeLabel(nodeId, label);
        } else {
          set((state) => ({
            nodes: state.nodes.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, label } } : n)),
          }));
        }
      },

      updateNodeSubType: (nodeId, subType, applyDefaults = false) => {
        const bridge = get().modelerBridge;
        if (bridge) {
          bridge.updateNodeSubType(nodeId, subType, applyDefaults);
        } else {
          const category = SUBTYPE_CATEGORY[subType];
          const defaults = defaultAttributesForSubType(subType);
          set((state) => ({
            nodes: state.nodes.map((n) =>
              n.id === nodeId
                ? {
                    ...n,
                    data: {
                      ...n.data,
                      subType,
                      category,
                      attributes: applyDefaults ? defaults : n.data.attributes,
                    },
                  }
                : n
            ),
          }));
        }
      },

      updateNodeAttributes: (nodeId, attrs) => {
        const bridge = get().modelerBridge;
        if (bridge) {
          bridge.updateNodeAttributes(nodeId, attrs);
        } else {
          set((state) => ({
            nodes: state.nodes.map((n) =>
              n.id === nodeId
                ? { ...n, data: { ...n.data, attributes: { ...n.data.attributes, ...attrs } } }
                : n
            ),
          }));
        }
      },

      addBuildingBlock: (block) => {
        get().modelerBridge?.addBuildingBlock(block);
      },

      removeNode: (nodeId) => {
        get().modelerBridge?.removeNode(nodeId);
      },

      setSelectedNodeId: (id) => {
        set({ selectedNodeId: id });
      },

      runEvaluation: () => {
        const { nodes, edges } = get();
        if (!nodes.length) return;
        set({
          ...evaluate(nodes, edges),
          isEvaluationMode: true,
        });
      },

      clearEvaluation: () => {
        set({ nodes: stripRecommendations(get().nodes), ...EMPTY_EVAL });
      },

      toggleEvaluationMode: () => {
        if (get().isEvaluationMode) get().clearEvaluation();
        else get().runEvaluation();
      },

      loadPresetXml: async (bpmnXml) => {
        set({ bpmnXml, selectedNodeId: null, ...EMPTY_EVAL });
        const bridge = get().modelerBridge;
        if (bridge) {
          await bridge.importXml(bpmnXml);
        }
      },

      resetCanvas: async () => {
        set({ bpmnXml: EMPTY_BPMN_XML, selectedNodeId: null, ...EMPTY_EVAL });
        const bridge = get().modelerBridge;
        if (bridge) {
          await bridge.importXml(EMPTY_BPMN_XML);
        }
      },

      exportBpmnXml: async () => {
        const bridge = get().modelerBridge;
        if (bridge) {
          const xml = await bridge.saveXml();
          set({ bpmnXml: xml });
          return xml;
        }
        return get().bpmnXml;
      },
    }),
    {
      name: 'bpm-recommender-store',
      version: 6,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state) => ({
        bpmnXml: state.bpmnXml,
      }),
      migrate: (persisted, version) => {
        if (version < 6 || !persisted || typeof (persisted as { bpmnXml?: unknown }).bpmnXml !== 'string') {
          return { bpmnXml: PROCESS_PRESETS[0].bpmnXml };
        }
        return persisted as { bpmnXml: string };
      },
    }
  )
);
