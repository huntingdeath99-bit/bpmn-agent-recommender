import type {
  ApiAvailability,
  BPMFlowNode,
  BPMNodeAttributes,
  DataSensitivity,
  DataStructure,
  ErrorTolerance,
  GraphNodeMetrics,
  NodeCategory,
  NodeSubType,
  ProcessEdge,
  Scale1to5,
  SlaMode,
} from '@/types/bpm';
import { SUBTYPE_CATEGORY, SUBTYPE_LABELS, normalizeSubType } from '@/types/bpm';

// ─── Custom BPMN 2.0 Moddle Extension (`kmu:*`) ──────────────────────────────
//
// Registered with bpmn-js via `moddleExtensions: { kmu: KMU_MODDLE_DESCRIPTOR }`
// so that our SME process attributes (K1–K11, duration, hourly rate, API)
// are serialized as standard XML attributes on BPMN elements and survive .bpmn export/import.

export const KMU_MODDLE_DESCRIPTOR = {
  name: 'KMU Process Attributes',
  uri: 'http://kmu-recommender.local/schema/bpmn/kmu',
  prefix: 'kmu',
  xml: {
    tagAlias: 'lowerCase',
  },
  types: [
    {
      name: 'AnalyzedElement',
      extends: ['bpmn:FlowNode', 'bpmn:DataStoreReference', 'bpmn:DataObjectReference'],
      properties: [
        { name: 'subType', isAttr: true, type: 'String' },
        { name: 'dataStructure', isAttr: true, type: 'String' }, // K2
        { name: 'frequencyPerDay', isAttr: true, type: 'Integer' }, // K11
        { name: 'durationMinutes', isAttr: true, type: 'Integer' },
        { name: 'hourlyRateEur', isAttr: true, type: 'Integer' },
        { name: 'errorTolerance', isAttr: true, type: 'String' }, // K7
        { name: 'apiAvailability', isAttr: true, type: 'String' },
        { name: 'dataSensitivity', isAttr: true, type: 'String' }, // K8
        { name: 'determinismLevel', isAttr: true, type: 'Integer' }, // K1 (1..5)
        { name: 'knowledgeIntensity', isAttr: true, type: 'Integer' }, // K3 (1..5)
        { name: 'taskComplexity', isAttr: true, type: 'Integer' }, // K4 (1..5)
        { name: 'empathyRequirement', isAttr: true, type: 'Integer' }, // K9 (1..5)
        { name: 'slaMode', isAttr: true, type: 'String' }, // K10 ('realtime' | 'batch')
      ],
    },
  ],
};

// ─── BPMN Element Classification ─────────────────────────────────────────────

const ANALYZED_BPMN_TYPES = new Set<string>([
  'bpmn:StartEvent',
  'bpmn:IntermediateCatchEvent',
  'bpmn:IntermediateThrowEvent',
  'bpmn:BoundaryEvent',
  'bpmn:Task',
  'bpmn:UserTask',
  'bpmn:ManualTask',
  'bpmn:SendTask',
  'bpmn:ReceiveTask',
  'bpmn:ServiceTask',
  'bpmn:ScriptTask',
  'bpmn:BusinessRuleTask',
  'bpmn:CallActivity',
  'bpmn:SubProcess',
  'bpmn:ExclusiveGateway',
  'bpmn:InclusiveGateway',
  'bpmn:ParallelGateway',
  'bpmn:ComplexGateway',
  'bpmn:EventBasedGateway',
  'bpmn:DataStoreReference',
]);

export const BPMN_TYPE_GERMAN_LABEL: Record<string, string> = {
  'bpmn:StartEvent': 'Start-Event (BPMN 2.0)',
  'bpmn:IntermediateCatchEvent': 'Zwischen-Event (Catch)',
  'bpmn:IntermediateThrowEvent': 'Zwischen-Event (Throw)',
  'bpmn:BoundaryEvent': 'Angeheftetes Event',
  'bpmn:EndEvent': 'End-Event (BPMN 2.0)',
  'bpmn:Task': 'Allgemeiner Task',
  'bpmn:UserTask': 'User Task (Benutzeraufgabe)',
  'bpmn:ManualTask': 'Manual Task (Manuelle Aufgabe)',
  'bpmn:SendTask': 'Send Task (Sendeaufgabe)',
  'bpmn:ReceiveTask': 'Receive Task (Empfangsaufgabe)',
  'bpmn:ServiceTask': 'Service Task (System-/API-Aufruf)',
  'bpmn:ScriptTask': 'Script Task (Skript)',
  'bpmn:BusinessRuleTask': 'Business Rule Task (Regelprüfung)',
  'bpmn:CallActivity': 'Call Activity (Aufruf-Aktivität)',
  'bpmn:SubProcess': 'Teilprozess (Sub-Process)',
  'bpmn:ExclusiveGateway': 'Exklusives Gateway (XOR)',
  'bpmn:InclusiveGateway': 'Inklusives Gateway (OR)',
  'bpmn:ParallelGateway': 'Paralleles Gateway (AND)',
  'bpmn:ComplexGateway': 'Komplexes Gateway',
  'bpmn:EventBasedGateway': 'Ereignisbasiertes Gateway',
  'bpmn:DataStoreReference': 'Datenspeicher (Data Store)',
};

export function isAnalyzableBpmnType(type?: string): boolean {
  return Boolean(type && ANALYZED_BPMN_TYPES.has(type));
}

// ─── Minimal shape interfaces for diagram-js / bpmn-js elements ──────────────

export interface BpmnBusinessObject {
  id: string;
  $type: string;
  name?: string;
  eventDefinitions?: Array<{ $type: string }>;
  $attrs?: Record<string, unknown>;
  subType?: string;
  dataStructure?: string;
  frequencyPerDay?: number | string;
  durationMinutes?: number | string;
  hourlyRateEur?: number | string;
  errorTolerance?: string;
  apiAvailability?: string;
  dataSensitivity?: string;
  determinismLevel?: number | string;
  knowledgeIntensity?: number | string;
  taskComplexity?: number | string;
  empathyRequirement?: number | string;
  slaMode?: string;
  get?: (key: string) => unknown;
}

export interface BpmnConnectionLike {
  id: string;
  type: string;
  source?: BpmnElementLike;
  target?: BpmnElementLike;
  waypoints?: Array<{ x: number; y: number }>;
  businessObject?: BpmnBusinessObject;
}

export interface BpmnElementLike {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  businessObject?: BpmnBusinessObject;
  incoming?: BpmnConnectionLike[];
  outgoing?: BpmnConnectionLike[];
  labelTarget?: BpmnElementLike;
}

// ─── Smart SubType & Attribute Defaults for freshly drawn BPMN elements ──────

const VALID_SUBTYPES = new Set<string>(Object.keys(SUBTYPE_CATEGORY));
const VALID_DATA_STRUCTURES = new Set<DataStructure>(['structured', 'semi_structured', 'unstructured']);
const VALID_ERROR_TOLERANCES = new Set<ErrorTolerance>(['high', 'medium', 'critical_zero_tolerance']);
const VALID_API_AVAILABILITIES = new Set<ApiAvailability>([
  'modern_rest_graphql',
  'legacy_db_csv',
  'no_api_ui_only',
]);
const VALID_SENSITIVITIES = new Set<DataSensitivity>(['public', 'internal', 'strictly_confidential_pii']);
const VALID_SLA_MODES = new Set<SlaMode>(['realtime', 'batch']);

export function inferDefaultSubType(bpmnType: string, bo?: BpmnBusinessObject): NodeSubType {
  const name = (bo?.name ?? '').toLowerCase();
  const evDef = bo?.eventDefinitions?.[0]?.$type;

  if (
    bpmnType === 'bpmn:StartEvent' ||
    bpmnType === 'bpmn:IntermediateCatchEvent' ||
    bpmnType === 'bpmn:ReceiveTask'
  ) {
    if (evDef === 'bpmn:TimerEventDefinition' || name.includes('timer') || name.includes('zeit')) {
      return 'scheduled';
    }
    return 'event_input';
  }

  if (bpmnType === 'bpmn:ParallelGateway') {
    return 'parallel_gateway';
  }

  if (bpmnType.endsWith('Gateway')) {
    return 'decision_branch';
  }

  if (bpmnType === 'bpmn:BusinessRuleTask') {
    return 'approval';
  }

  if (
    bpmnType === 'bpmn:DataStoreReference' ||
    bpmnType === 'bpmn:ServiceTask' ||
    bpmnType === 'bpmn:ScriptTask'
  ) {
    return 'info_system';
  }

  if (bpmnType === 'bpmn:SendTask' || bpmnType === 'bpmn:IntermediateThrowEvent') {
    return 'communication';
  }

  if (name.includes('freigabe') || name.includes('genehmig') || name.includes('prüfschritt')) {
    return 'approval';
  }
  return 'manual_task';
}

export function defaultAttributesForSubType(subType: NodeSubType): BPMNodeAttributes {
  const category = SUBTYPE_CATEGORY[subType];
  switch (subType) {
    case 'event_input':
    case 'email_inbox':
      return {
        dataStructure: 'unstructured',
        frequencyPerDay: 30,
        durationMinutes: 3,
        hourlyRateEur: 55,
        errorTolerance: 'medium',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: 3,
        knowledgeIntensity: 2,
        taskComplexity: 2,
        empathyRequirement: 1,
        slaMode: 'batch',
      };
    case 'phone_call':
      return {
        dataStructure: 'unstructured',
        frequencyPerDay: 30,
        durationMinutes: 5,
        hourlyRateEur: 55,
        errorTolerance: 'medium',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: 4,
        knowledgeIntensity: 2,
        taskComplexity: 2,
        empathyRequirement: 3,
        slaMode: 'realtime',
      };
    case 'file_upload':
      return {
        dataStructure: 'semi_structured',
        frequencyPerDay: 20,
        durationMinutes: 3,
        hourlyRateEur: 55,
        errorTolerance: 'medium',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: 3,
        knowledgeIntensity: 2,
        taskComplexity: 2,
        empathyRequirement: 1,
        slaMode: 'batch',
      };
    case 'web_form':
    case 'scheduled':
      return {
        dataStructure: 'structured',
        frequencyPerDay: 15,
        durationMinutes: 1,
        hourlyRateEur: 55,
        errorTolerance: 'medium',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: 1,
        knowledgeIntensity: 1,
        taskComplexity: 1,
        empathyRequirement: 1,
        slaMode: subType === 'web_form' ? 'realtime' : 'batch',
      };
    case 'manual_task':
    case 'data_entry':
      return {
        dataStructure: 'semi_structured',
        frequencyPerDay: 25,
        durationMinutes: 15,
        hourlyRateEur: 55,
        errorTolerance: 'medium',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: 3,
        knowledgeIntensity: 2,
        taskComplexity: 2,
        empathyRequirement: 1,
        slaMode: 'batch',
      };
    case 'document_check':
      return {
        dataStructure: 'semi_structured',
        frequencyPerDay: 25,
        durationMinutes: 10,
        hourlyRateEur: 55,
        errorTolerance: 'medium',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: 3,
        knowledgeIntensity: 4,
        taskComplexity: 3,
        empathyRequirement: 1,
        slaMode: 'batch',
      };
    case 'research':
      return {
        dataStructure: 'unstructured',
        frequencyPerDay: 15,
        durationMinutes: 15,
        hourlyRateEur: 55,
        errorTolerance: 'high',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: 4,
        knowledgeIntensity: 5,
        taskComplexity: 3,
        empathyRequirement: 1,
        slaMode: 'realtime',
      };
    case 'communication':
      return {
        dataStructure: 'unstructured',
        frequencyPerDay: 20,
        durationMinutes: 10,
        hourlyRateEur: 55,
        errorTolerance: 'high',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: 4,
        knowledgeIntensity: 3,
        taskComplexity: 3,
        empathyRequirement: 4,
        slaMode: 'realtime',
      };
    case 'manual_transfer':
      return {
        dataStructure: 'structured',
        frequencyPerDay: 20,
        durationMinutes: 6,
        hourlyRateEur: 55,
        errorTolerance: 'medium',
        apiAvailability: 'legacy_db_csv',
        dataSensitivity: 'internal',
        determinismLevel: 1,
        knowledgeIntensity: 1,
        taskComplexity: 1,
        empathyRequirement: 1,
        slaMode: 'batch',
      };
    case 'calculation':
      return {
        dataStructure: 'structured',
        frequencyPerDay: 12,
        durationMinutes: 25,
        hourlyRateEur: 65,
        errorTolerance: 'medium',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: 2,
        knowledgeIntensity: 3,
        taskComplexity: 3,
        empathyRequirement: 1,
        slaMode: 'batch',
      };
    case 'approval':
    case 'compliance_check':
      return {
        dataStructure: 'structured',
        frequencyPerDay: 10,
        durationMinutes: 12,
        hourlyRateEur: 85,
        errorTolerance: 'critical_zero_tolerance',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'strictly_confidential_pii',
        determinismLevel: 4,
        knowledgeIntensity: 4,
        taskComplexity: 4,
        empathyRequirement: subType === 'approval' ? 3 : 2,
        slaMode: 'batch',
      };
    case 'quality_gate':
      return {
        dataStructure: 'structured',
        frequencyPerDay: 15,
        durationMinutes: 10,
        hourlyRateEur: 65,
        errorTolerance: 'critical_zero_tolerance',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: 2,
        knowledgeIntensity: 3,
        taskComplexity: 3,
        empathyRequirement: 1,
        slaMode: 'batch',
      };
    case 'decision_branch':
    case 'parallel_gateway':
      return {
        dataStructure: 'structured',
        frequencyPerDay: 20,
        durationMinutes: 5,
        hourlyRateEur: 60,
        errorTolerance: 'medium',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: 2,
        knowledgeIntensity: 2,
        taskComplexity: 2,
        empathyRequirement: 1,
        slaMode: 'realtime',
      };
    case 'info_system':
      return {
        dataStructure: 'structured',
        frequencyPerDay: 20,
        durationMinutes: 5,
        hourlyRateEur: 55,
        errorTolerance: 'medium',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: 1,
        knowledgeIntensity: 1,
        taskComplexity: 1,
        empathyRequirement: 1,
        slaMode: 'batch',
      };
    case 'erp_sap':
      return {
        dataStructure: 'structured',
        frequencyPerDay: 25,
        durationMinutes: 5,
        hourlyRateEur: 55,
        errorTolerance: 'critical_zero_tolerance',
        apiAvailability: 'legacy_db_csv',
        dataSensitivity: 'strictly_confidential_pii',
        determinismLevel: 1,
        knowledgeIntensity: 1,
        taskComplexity: 2,
        empathyRequirement: 1,
        slaMode: 'batch',
      };
    default:
      return {
        dataStructure: category === 'system_sink' ? 'structured' : 'semi_structured',
        frequencyPerDay: 20,
        durationMinutes: 5,
        hourlyRateEur: 55,
        errorTolerance: 'medium',
        apiAvailability: 'modern_rest_graphql',
        dataSensitivity: 'internal',
        determinismLevel: category === 'system_sink' ? 1 : 3,
        knowledgeIntensity: category === 'system_sink' ? 1 : 2,
        taskComplexity: category === 'system_sink' ? 1 : 2,
        empathyRequirement: 1,
        slaMode: 'batch',
      };
  }
}

// ─── Read / Extract Attributes from a BPMN BusinessObject ────────────────────

function readRawAttr(bo: BpmnBusinessObject | undefined, key: string): unknown {
  if (!bo) return undefined;
  const direct = (bo as unknown as Record<string, unknown>)[key];
  if (direct !== undefined) return direct;
  if (typeof bo.get === 'function') {
    const viaGet = bo.get(`kmu:${key}`) ?? bo.get(key);
    if (viaGet !== undefined) return viaGet;
  }
  return bo.$attrs?.[`kmu:${key}`] ?? bo.$attrs?.[key];
}

function toNumber(val: unknown, fallback: number, min: number, max: number): number {
  const n = typeof val === 'number' ? val : typeof val === 'string' ? Number(val) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function toScale1to5(val: unknown, fallback: Scale1to5): Scale1to5 {
  return toNumber(val, fallback, 1, 5) as Scale1to5;
}

export function extractNodeFromBpmnElement(element: BpmnElementLike): BPMFlowNode {
  const bo = element.businessObject;
  const rawSubType = readRawAttr(bo, 'subType');
  const matchedSubType: NodeSubType =
    typeof rawSubType === 'string' && VALID_SUBTYPES.has(rawSubType)
      ? (rawSubType as NodeSubType)
      : inferDefaultSubType(element.type, bo);

  const subType: NodeSubType = normalizeSubType(matchedSubType);
  const category: NodeCategory = SUBTYPE_CATEGORY[subType];
  const defaults = defaultAttributesForSubType(matchedSubType);

  const rawDS = readRawAttr(bo, 'dataStructure');
  const rawET = readRawAttr(bo, 'errorTolerance');
  const rawAPI = readRawAttr(bo, 'apiAvailability');
  const rawSens = readRawAttr(bo, 'dataSensitivity');
  const rawSla = readRawAttr(bo, 'slaMode');

  const attributes: BPMNodeAttributes = {
    dataStructure:
      typeof rawDS === 'string' && VALID_DATA_STRUCTURES.has(rawDS as DataStructure)
        ? (rawDS as DataStructure)
        : defaults.dataStructure,
    frequencyPerDay: toNumber(readRawAttr(bo, 'frequencyPerDay'), defaults.frequencyPerDay, 1, 500),
    durationMinutes: toNumber(readRawAttr(bo, 'durationMinutes'), defaults.durationMinutes, 1, 120),
    hourlyRateEur: toNumber(readRawAttr(bo, 'hourlyRateEur'), defaults.hourlyRateEur, 20, 250),
    errorTolerance:
      typeof rawET === 'string' && VALID_ERROR_TOLERANCES.has(rawET as ErrorTolerance)
        ? (rawET as ErrorTolerance)
        : defaults.errorTolerance,
    apiAvailability:
      typeof rawAPI === 'string' && VALID_API_AVAILABILITIES.has(rawAPI as ApiAvailability)
        ? (rawAPI as ApiAvailability)
        : defaults.apiAvailability,
    dataSensitivity:
      typeof rawSens === 'string' && VALID_SENSITIVITIES.has(rawSens as DataSensitivity)
        ? (rawSens as DataSensitivity)
        : defaults.dataSensitivity,
    determinismLevel: toScale1to5(readRawAttr(bo, 'determinismLevel'), defaults.determinismLevel),
    knowledgeIntensity: toScale1to5(readRawAttr(bo, 'knowledgeIntensity'), defaults.knowledgeIntensity),
    taskComplexity: toScale1to5(readRawAttr(bo, 'taskComplexity'), defaults.taskComplexity),
    empathyRequirement: toScale1to5(readRawAttr(bo, 'empathyRequirement'), defaults.empathyRequirement),
    slaMode:
      typeof rawSla === 'string' && VALID_SLA_MODES.has(rawSla as SlaMode)
        ? (rawSla as SlaMode)
        : defaults.slaMode,
  };

  const label =
    (bo?.name && bo.name.trim()) ||
    SUBTYPE_LABELS[subType] ||
    BPMN_TYPE_GERMAN_LABEL[element.type] ||
    element.id;

  return {
    id: element.id,
    bpmnType: element.type,
    position: { x: element.x ?? 0, y: element.y ?? 0 },
    size: { width: element.width ?? 100, height: element.height ?? 80 },
    data: {
      label,
      category,
      subType,
      attributes,
    },
  };
}

// ─── Extract Complete Process Graph (Nodes + Edges) from ElementRegistry ─────

const CONNECTION_TYPES = new Set<string>([
  'bpmn:SequenceFlow',
  'bpmn:MessageFlow',
  'bpmn:DataOutputAssociation',
  'bpmn:DataInputAssociation',
  'bpmn:Association',
]);

// ─── Automatic Graph Metrics (K5 Bottleneck & K6 BPMN Topology) ──────────────

/**
 * Zykluserkennung via Tiefensuche (DFS / stark zusammenhängende Komponenten).
 * Ein Knoten liegt in einem Zyklus, wenn seine Komponente mindestens 2 Knoten umfasst oder eine Selbstschleife existiert.
 */
function findNodesInCycles(nodeIds: string[], edges: ProcessEdge[]): Set<string> {
  const adj = new Map<string, string[]>();
  nodeIds.forEach((id) => adj.set(id, []));
  const selfLoops = new Set<string>();

  for (const e of edges) {
    if (!adj.has(e.source) || !adj.has(e.target)) continue;
    adj.get(e.source)!.push(e.target);
    if (e.source === e.target) selfLoops.add(e.source);
  }

  let index = 0;
  const indices = new Map<string, number>();
  const lowlink = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const inCycle = new Set<string>(selfLoops);

  function strongConnect(v: string) {
    indices.set(v, index);
    lowlink.set(v, index);
    index += 1;
    stack.push(v);
    onStack.add(v);

    for (const w of adj.get(v) ?? []) {
      if (!indices.has(w)) {
        strongConnect(w);
        lowlink.set(v, Math.min(lowlink.get(v)!, lowlink.get(w)!));
      } else if (onStack.has(w)) {
        lowlink.set(v, Math.min(lowlink.get(v)!, indices.get(w)!));
      }
    }

    if (lowlink.get(v) === indices.get(v)) {
      const scc: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        scc.push(w);
      } while (w !== v);

      if (scc.length >= 2) {
        scc.forEach((id) => inCycle.add(id));
      }
    }
  }

  for (const id of nodeIds) {
    if (!indices.has(id)) strongConnect(id);
  }

  return inCycle;
}

function isManualStep(node: BPMFlowNode): boolean {
  return (
    node.data.category === 'manual_task' ||
    node.data.subType === 'approval' ||
    node.bpmnType === 'bpmn:UserTask' ||
    node.bpmnType === 'bpmn:ManualTask' ||
    node.bpmnType === 'bpmn:SendTask'
  );
}

/**
 * Computes K5 (Bottleneck / Bottleneck Relocation) and K6 (BPMN Topology) metrics
 * for every node in the process graph.
 */
export function computeGraphMetrics(
  nodes: BPMFlowNode[],
  edges: ProcessEdge[]
): Record<string, GraphNodeMetrics> {
  const nodeMap = new Map<string, BPMFlowNode>();
  nodes.forEach((n) => nodeMap.set(n.id, n));

  const validEdges = edges.filter((e) => nodeMap.has(e.source) && nodeMap.has(e.target));

  // K5: Daily workload per node (frequencyPerDay * durationMinutes)
  const workloads = new Map<string, number>();
  let maxWorkload = 0;
  for (const n of nodes) {
    const wl = n.data.attributes.frequencyPerDay * n.data.attributes.durationMinutes;
    workloads.set(n.id, wl);
    if (wl > maxWorkload) maxWorkload = wl;
  }

  // Top workload segment: >= 75 % of the process's peak daily workload (if >= 2 nodes & workload > 0)
  const bottleneckIds = new Set<string>();
  if (nodes.length >= 2 && maxWorkload > 0) {
    const threshold = maxWorkload * 0.75;
    for (const n of nodes) {
      if ((workloads.get(n.id) ?? 0) >= threshold) {
        bottleneckIds.add(n.id);
      }
    }
  }

  // Adjacency lists
  const incomingMap = new Map<string, string[]>();
  const outgoingMap = new Map<string, string[]>();
  nodes.forEach((n) => {
    incomingMap.set(n.id, []);
    outgoingMap.set(n.id, []);
  });
  for (const e of validEdges) {
    outgoingMap.get(e.source)!.push(e.target);
    incomingMap.get(e.target)!.push(e.source);
  }

  // K6: Zykluserkennung via Tiefensuche (DFS)
  const cycleNodes = findNodesInCycles(
    nodes.map((n) => n.id),
    validEdges
  );

  const isParallel = (n?: BPMFlowNode) => Boolean(n && n.bpmnType === 'bpmn:ParallelGateway');
  const isXor = (n?: BPMFlowNode) =>
    Boolean(
      n &&
        (n.bpmnType === 'bpmn:ExclusiveGateway' ||
          n.bpmnType === 'bpmn:InclusiveGateway' ||
          n.bpmnType === 'bpmn:EventBasedGateway' ||
          (n.data.category === 'logic_gate' && (outgoingMap.get(n.id)?.length ?? 0) >= 2))
    );

  const metrics: Record<string, GraphNodeMetrics> = {};
  for (const n of nodes) {
    const inIds = incomingMap.get(n.id) ?? [];
    const outIds = outgoingMap.get(n.id) ?? [];
    const neighborNodes = [...inIds, ...outIds].map((id) => nodeMap.get(id)).filter(Boolean) as BPMFlowNode[];

    const isBottleneck = bottleneckIds.has(n.id);
    const precedesManualBottleneck =
      !isBottleneck &&
      outIds.some((tid) => {
        const target = nodeMap.get(tid);
        return Boolean(target && bottleneckIds.has(tid) && isManualStep(target));
      });

    metrics[n.id] = {
      dailyWorkloadMinutes: workloads.get(n.id) ?? 0,
      isBottleneck,
      precedesManualBottleneck,
      isInCycle: cycleNodes.has(n.id),
      hasParallelGateway: isParallel(n) || neighborNodes.some((nb) => isParallel(nb)),
      hasXorGateway: isXor(n) || neighborNodes.some((nb) => isXor(nb)),
      isMergeNode: inIds.length >= 2,
    };
  }

  return metrics;
}

export function extractGraphFromRegistry(elements: Array<BpmnElementLike | BpmnConnectionLike>): {
  nodes: BPMFlowNode[];
  edges: ProcessEdge[];
} {
  const nodes: BPMFlowNode[] = [];
  const nodeIds = new Set<string>();

  for (const el of elements) {
    // Skip labels, connections, root shapes, pools, lanes, text annotations
    if ('waypoints' in el && Array.isArray(el.waypoints)) continue;
    const shape = el as BpmnElementLike;
    if (shape.labelTarget) continue;
    if (!isAnalyzableBpmnType(shape.type)) continue;

    const node = extractNodeFromBpmnElement(shape);
    nodes.push(node);
    nodeIds.add(node.id);
  }

  const edges: ProcessEdge[] = [];
  for (const el of elements) {
    if (!CONNECTION_TYPES.has(el.type)) continue;
    const conn = el as BpmnConnectionLike;
    const sourceId = conn.source?.id;
    const targetId = conn.target?.id;
    if (!sourceId || !targetId) continue;
    if (!nodeIds.has(sourceId) || !nodeIds.has(targetId)) continue;

    const label = conn.businessObject?.name?.trim() || undefined;
    edges.push({
      id: conn.id,
      source: sourceId,
      target: targetId,
      label,
    });
  }

  // Attach K5 & K6 graph metrics to every extracted node
  const graphMetrics = computeGraphMetrics(nodes, edges);
  const enrichedNodes = nodes.map((n) => ({
    ...n,
    graphMetrics: graphMetrics[n.id],
  }));

  return { nodes: enrichedNodes, edges };
}
