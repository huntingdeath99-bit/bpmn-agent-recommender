import { BuildingBlock } from '@/types/bpm';
import { defaultAttributesForSubType } from '@/lib/bpmnAdapter';

export const BUILDING_BLOCKS: BuildingBlock[] = [
  // ─── 1. Prozessauslöser (BPMN 2.0 Start Events) ──────────────────────────
  {
    id: 'trigger_event_input',
    label: 'Ereignis- / Dateneingang',
    category: 'trigger',
    subType: 'event_input',
    bpmnType: 'bpmn:StartEvent',
    eventDefinitionType: 'bpmn:MessageEventDefinition',
    bpmnNotationLabel: 'Message Start Event',
    icon: 'Inbox',
    defaultAttributes: {
      ...defaultAttributesForSubType('event_input'),
    },
  },
  {
    id: 'trigger_scheduled',
    label: 'Zeitgesteuerter Start',
    category: 'trigger',
    subType: 'scheduled',
    bpmnType: 'bpmn:StartEvent',
    eventDefinitionType: 'bpmn:TimerEventDefinition',
    bpmnNotationLabel: 'Timer Start Event',
    icon: 'Clock',
    defaultAttributes: {
      ...defaultAttributesForSubType('scheduled'),
    },
  },

  // ─── 2. Menschliche Aufgaben (BPMN 2.0 User & Send Tasks) ────────────────
  {
    id: 'task_manual',
    label: 'Manuelle Aufgabe',
    category: 'manual_task',
    subType: 'manual_task',
    bpmnType: 'bpmn:UserTask',
    bpmnNotationLabel: 'User Task',
    icon: 'UserCheck',
    defaultAttributes: {
      ...defaultAttributesForSubType('manual_task'),
    },
  },
  {
    id: 'task_communication',
    label: 'Externe Kommunikation',
    category: 'manual_task',
    subType: 'communication',
    bpmnType: 'bpmn:SendTask',
    bpmnNotationLabel: 'Send Task',
    icon: 'MessageSquare',
    defaultAttributes: {
      ...defaultAttributesForSubType('communication'),
    },
  },

  // ─── 3. Logik & Steuerung (BPMN 2.0 Gateways & Freigabe-Task) ────────────
  {
    id: 'gate_decision',
    label: 'Entscheidung (XOR)',
    category: 'logic_gate',
    subType: 'decision_branch',
    bpmnType: 'bpmn:ExclusiveGateway',
    bpmnNotationLabel: 'Exclusive Gateway (XOR)',
    icon: 'GitBranch',
    defaultAttributes: {
      ...defaultAttributesForSubType('decision_branch'),
    },
  },
  {
    id: 'gate_parallel',
    label: 'Parallelisierung (AND)',
    category: 'logic_gate',
    subType: 'parallel_gateway',
    bpmnType: 'bpmn:ParallelGateway',
    bpmnNotationLabel: 'Parallel Gateway (AND)',
    icon: 'GitFork',
    defaultAttributes: {
      ...defaultAttributesForSubType('parallel_gateway'),
    },
  },
  {
    id: 'gate_approval',
    label: 'Freigabe / Prüfschritt',
    category: 'logic_gate',
    subType: 'approval',
    bpmnType: 'bpmn:UserTask',
    bpmnNotationLabel: 'User Task (Freigabe)',
    icon: 'ShieldCheck',
    defaultAttributes: {
      ...defaultAttributesForSubType('approval'),
    },
  },

  // ─── 4. Informationssysteme (BPMN 2.0 Service Task) ──────────────────────
  {
    id: 'system_info',
    label: 'Informationssystem',
    category: 'system_sink',
    subType: 'info_system',
    bpmnType: 'bpmn:ServiceTask',
    bpmnNotationLabel: 'Service Task',
    icon: 'Server',
    defaultAttributes: {
      ...defaultAttributesForSubType('info_system'),
    },
  },
];
