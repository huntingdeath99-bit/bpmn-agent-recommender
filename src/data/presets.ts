export interface ProcessPreset {
  id: string;
  title: string;
  description: string;
  icon: string;
  bpmnXml: string;
}

// ─── Empty BPMN 2.0 Starter Diagram (for Reset) ──────────────────────────────

export const EMPTY_BPMN_XML = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
  xmlns:kmu="http://kmu-recommender.local/schema/bpmn/kmu"
  id="Definitions_Empty"
  targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:process id="Process_Empty" name="Neuer Geschäftsprozess" isExecutable="false" />
  <bpmndi:BPMNDiagram id="BPMNDiagram_Empty">
    <bpmndi:BPMNPlane id="BPMNPlane_Empty" bpmnElement="Process_Empty" />
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;

// ─── Preset 1: Rechnungseingang & ERP-Verbuchung (Finanzen) ──────────────────
// Demonstriert: R1+R7 (BPMS bei 120×/Tag ERP-Buchung & RPA beim XOR-Gateway),
// R2 (Bottleneck Relocation vor inv_2), R3 (Ermessen bei Freigabe → A5),
// R4+R5 (High-Stakes + Komplexität bei Bestellabgleich → HITL A4 + RAG/CP5/XAI), R6 (PII → On-Premise LLM).

const INVOICE_BPMN_XML = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
  xmlns:kmu="http://kmu-recommender.local/schema/bpmn/kmu"
  id="Definitions_Invoice"
  targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:collaboration id="Collaboration_Invoice">
    <bpmn:participant id="Participant_Invoice" name="Rechnungseingang &amp; ERP-Verbuchung (Finanzbuchhaltung)" processRef="Process_Invoice" />
  </bpmn:collaboration>
  <bpmn:process id="Process_Invoice" name="Rechnungseingang &amp; ERP-Verbuchung" isExecutable="false">
    <bpmn:startEvent id="inv_1" name="Eingangsrechnung (PDF/Mail)"
      kmu:subType="email_inbox"
      kmu:dataStructure="unstructured"
      kmu:frequencyPerDay="40"
      kmu:durationMinutes="2"
      kmu:errorTolerance="medium"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="3"
      kmu:knowledgeIntensity="2"
      kmu:taskComplexity="2"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:outgoing>inv_e1</bpmn:outgoing>
      <bpmn:messageEventDefinition id="MessageEventDefinition_inv1" />
    </bpmn:startEvent>

    <bpmn:userTask id="inv_2" name="PDF-Daten abtippen &amp; erfassen"
      kmu:subType="data_entry"
      kmu:dataStructure="unstructured"
      kmu:frequencyPerDay="40"
      kmu:durationMinutes="15"
      kmu:errorTolerance="medium"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="3"
      kmu:knowledgeIntensity="2"
      kmu:taskComplexity="2"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:incoming>inv_e1</bpmn:incoming>
      <bpmn:outgoing>inv_e2</bpmn:outgoing>
    </bpmn:userTask>

    <bpmn:userTask id="inv_3" name="Bestellabgleich im ERP prüfen"
      kmu:subType="document_check"
      kmu:dataStructure="semi_structured"
      kmu:frequencyPerDay="40"
      kmu:durationMinutes="10"
      kmu:errorTolerance="critical_zero_tolerance"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="3"
      kmu:knowledgeIntensity="4"
      kmu:taskComplexity="4"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:incoming>inv_e2</bpmn:incoming>
      <bpmn:outgoing>inv_e3</bpmn:outgoing>
    </bpmn:userTask>

    <bpmn:exclusiveGateway id="inv_4" name="Abweichung?"
      kmu:subType="decision_branch"
      kmu:dataStructure="structured"
      kmu:frequencyPerDay="40"
      kmu:durationMinutes="3"
      kmu:errorTolerance="critical_zero_tolerance"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="1"
      kmu:knowledgeIntensity="2"
      kmu:taskComplexity="2"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:incoming>inv_e3</bpmn:incoming>
      <bpmn:outgoing>inv_e4</bpmn:outgoing>
      <bpmn:outgoing>inv_e6</bpmn:outgoing>
    </bpmn:exclusiveGateway>

    <bpmn:userTask id="inv_5" name="Abteilungsleiter-Freigabe"
      kmu:subType="approval"
      kmu:dataStructure="structured"
      kmu:frequencyPerDay="15"
      kmu:durationMinutes="10"
      kmu:errorTolerance="critical_zero_tolerance"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="4"
      kmu:knowledgeIntensity="4"
      kmu:taskComplexity="4"
      kmu:empathyRequirement="4"
      kmu:slaMode="batch">
      <bpmn:incoming>inv_e4</bpmn:incoming>
      <bpmn:outgoing>inv_e5</bpmn:outgoing>
    </bpmn:userTask>

    <bpmn:serviceTask id="inv_6" name="ERP-Buchung &amp; Archivierung"
      kmu:subType="erp_sap"
      kmu:dataStructure="structured"
      kmu:frequencyPerDay="120"
      kmu:durationMinutes="4"
      kmu:errorTolerance="critical_zero_tolerance"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="1"
      kmu:knowledgeIntensity="1"
      kmu:taskComplexity="2"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:incoming>inv_e5</bpmn:incoming>
      <bpmn:incoming>inv_e6</bpmn:incoming>
      <bpmn:outgoing>inv_e7</bpmn:outgoing>
    </bpmn:serviceTask>

    <bpmn:endEvent id="inv_end" name="Rechnung verbucht">
      <bpmn:incoming>inv_e7</bpmn:incoming>
    </bpmn:endEvent>

    <bpmn:sequenceFlow id="inv_e1" sourceRef="inv_1" targetRef="inv_2" />
    <bpmn:sequenceFlow id="inv_e2" sourceRef="inv_2" targetRef="inv_3" />
    <bpmn:sequenceFlow id="inv_e3" sourceRef="inv_3" targetRef="inv_4" />
    <bpmn:sequenceFlow id="inv_e4" name="Abweichung &gt; 2 %" sourceRef="inv_4" targetRef="inv_5" />
    <bpmn:sequenceFlow id="inv_e5" name="freigegeben" sourceRef="inv_5" targetRef="inv_6" />
    <bpmn:sequenceFlow id="inv_e6" name="keine Abweichung" sourceRef="inv_4" targetRef="inv_6" />
    <bpmn:sequenceFlow id="inv_e7" sourceRef="inv_6" targetRef="inv_end" />
  </bpmn:process>

  <bpmndi:BPMNDiagram id="BPMNDiagram_Invoice">
    <bpmndi:BPMNPlane id="BPMNPlane_Invoice" bpmnElement="Collaboration_Invoice">
      <bpmndi:BPMNShape id="Participant_Invoice_di" bpmnElement="Participant_Invoice" isHorizontal="true">
        <dc:Bounds x="80" y="120" width="1540" height="390" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="inv_1_di" bpmnElement="inv_1">
        <dc:Bounds x="162" y="232" width="36" height="36" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="135" y="276" width="90" height="27" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="inv_2_di" bpmnElement="inv_2">
        <dc:Bounds x="290" y="210" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="inv_3_di" bpmnElement="inv_3">
        <dc:Bounds x="530" y="210" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="inv_4_di" bpmnElement="inv_4" isMarkerVisible="true">
        <dc:Bounds x="775" y="225" width="50" height="50" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="763" y="196" width="74" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="inv_5_di" bpmnElement="inv_5">
        <dc:Bounds x="920" y="360" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="inv_6_di" bpmnElement="inv_6">
        <dc:Bounds x="1180" y="210" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="inv_end_di" bpmnElement="inv_end">
        <dc:Bounds x="1432" y="232" width="36" height="36" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="1408" y="276" width="84" height="27" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="inv_e1_di" bpmnElement="inv_e1">
        <di:waypoint x="198" y="250" />
        <di:waypoint x="290" y="250" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="inv_e2_di" bpmnElement="inv_e2">
        <di:waypoint x="440" y="250" />
        <di:waypoint x="530" y="250" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="inv_e3_di" bpmnElement="inv_e3">
        <di:waypoint x="680" y="250" />
        <di:waypoint x="775" y="250" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="inv_e4_di" bpmnElement="inv_e4">
        <di:waypoint x="800" y="275" />
        <di:waypoint x="800" y="400" />
        <di:waypoint x="920" y="400" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="810" y="378" width="92" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="inv_e5_di" bpmnElement="inv_e5">
        <di:waypoint x="1070" y="400" />
        <di:waypoint x="1255" y="400" />
        <di:waypoint x="1255" y="290" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="1125" y="378" width="60" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="inv_e6_di" bpmnElement="inv_e6">
        <di:waypoint x="825" y="250" />
        <di:waypoint x="1180" y="250" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="955" y="228" width="90" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="inv_e7_di" bpmnElement="inv_e7">
        <di:waypoint x="1330" y="250" />
        <di:waypoint x="1432" y="250" />
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;

// ─── Preset 2: Technischer Kundenservice & Ticket-Triage (Support) ───────────
// Demonstriert: Echtzeit-SLA (Dim. D: Fast-Tier & Sync-HITL), R5+K3 (Multi-Agent + RAG
// mit Routing/Triage bei Wissenssuche), vollständige XOR-Verzweigung mit 2nd-Level-Eskalation
// (R3 Empathie = 5 & R5 Komplexität = 5 → HITL Agent-Assisted Human A5) sowie R1+R7 (BPMS bei Ticketsystem).

const SUPPORT_BPMN_XML = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
  xmlns:kmu="http://kmu-recommender.local/schema/bpmn/kmu"
  id="Definitions_Support"
  targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:collaboration id="Collaboration_Support">
    <bpmn:participant id="Participant_Support" name="Technischer Kundenservice &amp; Ticket-Triage (1st/2nd Level Support)" processRef="Process_Support" />
  </bpmn:collaboration>
  <bpmn:process id="Process_Support" name="Technischer Kundenservice &amp; Ticket-Triage" isExecutable="false">
    <bpmn:startEvent id="sup_1" name="Kundenanfrage (Mail/Chat)"
      kmu:subType="phone_call"
      kmu:dataStructure="unstructured"
      kmu:frequencyPerDay="60"
      kmu:durationMinutes="3"
      kmu:errorTolerance="high"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="3"
      kmu:knowledgeIntensity="2"
      kmu:taskComplexity="2"
      kmu:empathyRequirement="2"
      kmu:slaMode="realtime">
      <bpmn:outgoing>sup_e1</bpmn:outgoing>
      <bpmn:messageEventDefinition id="MessageEventDefinition_sup1" />
    </bpmn:startEvent>

    <bpmn:userTask id="sup_2" name="Ticket klassifizieren &amp; priorisieren"
      kmu:subType="data_entry"
      kmu:dataStructure="unstructured"
      kmu:frequencyPerDay="60"
      kmu:durationMinutes="6"
      kmu:errorTolerance="high"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="3"
      kmu:knowledgeIntensity="3"
      kmu:taskComplexity="2"
      kmu:empathyRequirement="1"
      kmu:slaMode="realtime">
      <bpmn:incoming>sup_e1</bpmn:incoming>
      <bpmn:outgoing>sup_e2</bpmn:outgoing>
    </bpmn:userTask>

    <bpmn:userTask id="sup_3" name="Wissensdatenbank durchsuchen"
      kmu:subType="research"
      kmu:dataStructure="unstructured"
      kmu:frequencyPerDay="55"
      kmu:durationMinutes="15"
      kmu:errorTolerance="high"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="4"
      kmu:knowledgeIntensity="5"
      kmu:taskComplexity="4"
      kmu:empathyRequirement="1"
      kmu:slaMode="realtime">
      <bpmn:incoming>sup_e2</bpmn:incoming>
      <bpmn:outgoing>sup_e3</bpmn:outgoing>
    </bpmn:userTask>

    <bpmn:exclusiveGateway id="sup_4" name="Eskalation nötig?"
      kmu:subType="decision_branch"
      kmu:dataStructure="semi_structured"
      kmu:frequencyPerDay="55"
      kmu:durationMinutes="4"
      kmu:errorTolerance="medium"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="3"
      kmu:knowledgeIntensity="3"
      kmu:taskComplexity="3"
      kmu:empathyRequirement="2"
      kmu:slaMode="realtime">
      <bpmn:incoming>sup_e3</bpmn:incoming>
      <bpmn:outgoing>sup_e4</bpmn:outgoing>
      <bpmn:outgoing>sup_e7</bpmn:outgoing>
    </bpmn:exclusiveGateway>

    <bpmn:sendTask id="sup_5" name="Kundenantwort verfassen &amp; senden"
      kmu:subType="communication"
      kmu:dataStructure="unstructured"
      kmu:frequencyPerDay="45"
      kmu:durationMinutes="10"
      kmu:errorTolerance="high"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="4"
      kmu:knowledgeIntensity="4"
      kmu:taskComplexity="3"
      kmu:empathyRequirement="4"
      kmu:slaMode="realtime">
      <bpmn:incoming>sup_e4</bpmn:incoming>
      <bpmn:outgoing>sup_e5</bpmn:outgoing>
    </bpmn:sendTask>

    <bpmn:userTask id="sup_esc" name="2nd-Level-Eskalation &amp; Kulanz"
      kmu:subType="approval"
      kmu:dataStructure="unstructured"
      kmu:frequencyPerDay="10"
      kmu:durationMinutes="25"
      kmu:errorTolerance="critical_zero_tolerance"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="5"
      kmu:knowledgeIntensity="5"
      kmu:taskComplexity="5"
      kmu:empathyRequirement="5"
      kmu:slaMode="realtime">
      <bpmn:incoming>sup_e7</bpmn:incoming>
      <bpmn:outgoing>sup_e8</bpmn:outgoing>
    </bpmn:userTask>

    <bpmn:serviceTask id="sup_6" name="Ticketsystem aktualisieren"
      kmu:subType="crm_system"
      kmu:dataStructure="structured"
      kmu:frequencyPerDay="110"
      kmu:durationMinutes="3"
      kmu:errorTolerance="medium"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="1"
      kmu:knowledgeIntensity="1"
      kmu:taskComplexity="1"
      kmu:empathyRequirement="1"
      kmu:slaMode="realtime">
      <bpmn:incoming>sup_e5</bpmn:incoming>
      <bpmn:incoming>sup_e8</bpmn:incoming>
      <bpmn:outgoing>sup_e6</bpmn:outgoing>
    </bpmn:serviceTask>

    <bpmn:endEvent id="sup_end" name="Ticket gelöst">
      <bpmn:incoming>sup_e6</bpmn:incoming>
    </bpmn:endEvent>

    <bpmn:sequenceFlow id="sup_e1" sourceRef="sup_1" targetRef="sup_2" />
    <bpmn:sequenceFlow id="sup_e2" sourceRef="sup_2" targetRef="sup_3" />
    <bpmn:sequenceFlow id="sup_e3" sourceRef="sup_3" targetRef="sup_4" />
    <bpmn:sequenceFlow id="sup_e4" name="Standard-Fall" sourceRef="sup_4" targetRef="sup_5" />
    <bpmn:sequenceFlow id="sup_e5" sourceRef="sup_5" targetRef="sup_6" />
    <bpmn:sequenceFlow id="sup_e6" sourceRef="sup_6" targetRef="sup_end" />
    <bpmn:sequenceFlow id="sup_e7" name="Eskalation / VIP" sourceRef="sup_4" targetRef="sup_esc" />
    <bpmn:sequenceFlow id="sup_e8" name="geklärt" sourceRef="sup_esc" targetRef="sup_6" />
  </bpmn:process>

  <bpmndi:BPMNDiagram id="BPMNDiagram_Support">
    <bpmndi:BPMNPlane id="BPMNPlane_Support" bpmnElement="Collaboration_Support">
      <bpmndi:BPMNShape id="Participant_Support_di" bpmnElement="Participant_Support" isHorizontal="true">
        <dc:Bounds x="80" y="120" width="1540" height="390" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sup_1_di" bpmnElement="sup_1">
        <dc:Bounds x="162" y="232" width="36" height="36" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="135" y="276" width="90" height="27" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sup_2_di" bpmnElement="sup_2">
        <dc:Bounds x="290" y="210" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sup_3_di" bpmnElement="sup_3">
        <dc:Bounds x="530" y="210" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sup_4_di" bpmnElement="sup_4" isMarkerVisible="true">
        <dc:Bounds x="775" y="225" width="50" height="50" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="756" y="196" width="88" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sup_5_di" bpmnElement="sup_5">
        <dc:Bounds x="930" y="210" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sup_esc_di" bpmnElement="sup_esc">
        <dc:Bounds x="930" y="360" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sup_6_di" bpmnElement="sup_6">
        <dc:Bounds x="1190" y="210" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sup_end_di" bpmnElement="sup_end">
        <dc:Bounds x="1432" y="232" width="36" height="36" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="1418" y="276" width="65" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="sup_e1_di" bpmnElement="sup_e1">
        <di:waypoint x="198" y="250" />
        <di:waypoint x="290" y="250" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sup_e2_di" bpmnElement="sup_e2">
        <di:waypoint x="440" y="250" />
        <di:waypoint x="530" y="250" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sup_e3_di" bpmnElement="sup_e3">
        <di:waypoint x="680" y="250" />
        <di:waypoint x="775" y="250" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sup_e4_di" bpmnElement="sup_e4">
        <di:waypoint x="825" y="250" />
        <di:waypoint x="930" y="250" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="844" y="228" width="68" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sup_e5_di" bpmnElement="sup_e5">
        <di:waypoint x="1080" y="250" />
        <di:waypoint x="1190" y="250" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sup_e6_di" bpmnElement="sup_e6">
        <di:waypoint x="1340" y="250" />
        <di:waypoint x="1432" y="250" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sup_e7_di" bpmnElement="sup_e7">
        <di:waypoint x="800" y="275" />
        <di:waypoint x="800" y="400" />
        <di:waypoint x="930" y="400" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="812" y="378" width="84" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sup_e8_di" bpmnElement="sup_e8">
        <di:waypoint x="1080" y="400" />
        <di:waypoint x="1265" y="400" />
        <di:waypoint x="1265" y="290" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="1150" y="378" width="38" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;

// ─── Preset 3: Angebotskalkulation & Sonderfreigabe (Vertrieb) ───────────────
// Demonstriert: RAG + Multi-Agent bei komplexer Kalkulation (R5), R1 (RPA bei Vertriebssystem &
// Rabatt-Schwelle), R3+R4+R5+R6+R7 (Long-Tail 2×/Tag bei GF-Sonderfreigabe).

const SALES_BPMN_XML = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
  xmlns:kmu="http://kmu-recommender.local/schema/bpmn/kmu"
  id="Definitions_Sales"
  targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:collaboration id="Collaboration_Sales">
    <bpmn:participant id="Participant_Sales" name="Angebotskalkulation &amp; Sonderfreigabe (Vertrieb &amp; Geschäftsführung)" processRef="Process_Sales" />
  </bpmn:collaboration>
  <bpmn:process id="Process_Sales" name="Angebotskalkulation &amp; Sonderfreigabe" isExecutable="false">
    <bpmn:startEvent id="sal_1" name="Anfrage via Web-Formular"
      kmu:subType="web_form"
      kmu:dataStructure="semi_structured"
      kmu:frequencyPerDay="12"
      kmu:durationMinutes="3"
      kmu:errorTolerance="medium"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="3"
      kmu:knowledgeIntensity="2"
      kmu:taskComplexity="2"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:outgoing>sal_e1</bpmn:outgoing>
      <bpmn:messageEventDefinition id="MessageEventDefinition_sal1" />
    </bpmn:startEvent>

    <bpmn:userTask id="sal_2" name="Anforderungen &amp; Stückliste erfassen"
      kmu:subType="data_entry"
      kmu:dataStructure="semi_structured"
      kmu:frequencyPerDay="12"
      kmu:durationMinutes="20"
      kmu:errorTolerance="medium"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="4"
      kmu:knowledgeIntensity="4"
      kmu:taskComplexity="3"
      kmu:empathyRequirement="2"
      kmu:slaMode="batch">
      <bpmn:incoming>sal_e1</bpmn:incoming>
      <bpmn:outgoing>sal_e2</bpmn:outgoing>
    </bpmn:userTask>

    <bpmn:userTask id="sal_3" name="Preiskalkulation &amp; Marge berechnen"
      kmu:subType="calculation"
      kmu:dataStructure="semi_structured"
      kmu:frequencyPerDay="12"
      kmu:durationMinutes="30"
      kmu:errorTolerance="medium"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="4"
      kmu:knowledgeIntensity="4"
      kmu:taskComplexity="4"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:incoming>sal_e2</bpmn:incoming>
      <bpmn:outgoing>sal_e3</bpmn:outgoing>
    </bpmn:userTask>

    <bpmn:exclusiveGateway id="sal_4" name="Sonderrabatt?"
      kmu:subType="compliance_check"
      kmu:dataStructure="structured"
      kmu:frequencyPerDay="12"
      kmu:durationMinutes="5"
      kmu:errorTolerance="critical_zero_tolerance"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="1"
      kmu:knowledgeIntensity="2"
      kmu:taskComplexity="2"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:incoming>sal_e3</bpmn:incoming>
      <bpmn:outgoing>sal_e4</bpmn:outgoing>
      <bpmn:outgoing>sal_e6</bpmn:outgoing>
    </bpmn:exclusiveGateway>

    <bpmn:userTask id="sal_5" name="Geschäftsführer-Sonderfreigabe"
      kmu:subType="approval"
      kmu:dataStructure="structured"
      kmu:frequencyPerDay="2"
      kmu:durationMinutes="12"
      kmu:errorTolerance="critical_zero_tolerance"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="5"
      kmu:knowledgeIntensity="4"
      kmu:taskComplexity="5"
      kmu:empathyRequirement="5"
      kmu:slaMode="batch">
      <bpmn:incoming>sal_e4</bpmn:incoming>
      <bpmn:outgoing>sal_e5</bpmn:outgoing>
    </bpmn:userTask>

    <bpmn:serviceTask id="sal_6" name="Angebot im Vertriebssystem erstellen"
      kmu:subType="crm_system"
      kmu:dataStructure="structured"
      kmu:frequencyPerDay="12"
      kmu:durationMinutes="8"
      kmu:errorTolerance="medium"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="2"
      kmu:knowledgeIntensity="1"
      kmu:taskComplexity="1"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:incoming>sal_e5</bpmn:incoming>
      <bpmn:incoming>sal_e6</bpmn:incoming>
      <bpmn:outgoing>sal_e7</bpmn:outgoing>
    </bpmn:serviceTask>

    <bpmn:endEvent id="sal_end" name="Angebot versendet">
      <bpmn:incoming>sal_e7</bpmn:incoming>
    </bpmn:endEvent>

    <bpmn:sequenceFlow id="sal_e1" sourceRef="sal_1" targetRef="sal_2" />
    <bpmn:sequenceFlow id="sal_e2" sourceRef="sal_2" targetRef="sal_3" />
    <bpmn:sequenceFlow id="sal_e3" sourceRef="sal_3" targetRef="sal_4" />
    <bpmn:sequenceFlow id="sal_e4" name="Rabatt &gt; 15 %" sourceRef="sal_4" targetRef="sal_5" />
    <bpmn:sequenceFlow id="sal_e5" name="genehmigt" sourceRef="sal_5" targetRef="sal_6" />
    <bpmn:sequenceFlow id="sal_e6" name="Standardkonditionen" sourceRef="sal_4" targetRef="sal_6" />
    <bpmn:sequenceFlow id="sal_e7" sourceRef="sal_6" targetRef="sal_end" />
  </bpmn:process>

  <bpmndi:BPMNDiagram id="BPMNDiagram_Sales">
    <bpmndi:BPMNPlane id="BPMNPlane_Sales" bpmnElement="Collaboration_Sales">
      <bpmndi:BPMNShape id="Participant_Sales_di" bpmnElement="Participant_Sales" isHorizontal="true">
        <dc:Bounds x="80" y="120" width="1540" height="390" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sal_1_di" bpmnElement="sal_1">
        <dc:Bounds x="162" y="232" width="36" height="36" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="135" y="276" width="90" height="27" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sal_2_di" bpmnElement="sal_2">
        <dc:Bounds x="290" y="210" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sal_3_di" bpmnElement="sal_3">
        <dc:Bounds x="530" y="210" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sal_4_di" bpmnElement="sal_4" isMarkerVisible="true">
        <dc:Bounds x="775" y="225" width="50" height="50" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="762" y="196" width="76" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sal_5_di" bpmnElement="sal_5">
        <dc:Bounds x="920" y="360" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sal_6_di" bpmnElement="sal_6">
        <dc:Bounds x="1180" y="210" width="150" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="sal_end_di" bpmnElement="sal_end">
        <dc:Bounds x="1432" y="232" width="36" height="36" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="1405" y="276" width="90" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="sal_e1_di" bpmnElement="sal_e1">
        <di:waypoint x="198" y="250" />
        <di:waypoint x="290" y="250" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sal_e2_di" bpmnElement="sal_e2">
        <di:waypoint x="440" y="250" />
        <di:waypoint x="530" y="250" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sal_e3_di" bpmnElement="sal_e3">
        <di:waypoint x="680" y="250" />
        <di:waypoint x="775" y="250" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sal_e4_di" bpmnElement="sal_e4">
        <di:waypoint x="800" y="275" />
        <di:waypoint x="800" y="400" />
        <di:waypoint x="920" y="400" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="810" y="378" width="80" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sal_e5_di" bpmnElement="sal_e5">
        <di:waypoint x="1070" y="400" />
        <di:waypoint x="1255" y="400" />
        <di:waypoint x="1255" y="290" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="1125" y="378" width="56" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sal_e6_di" bpmnElement="sal_e6">
        <di:waypoint x="825" y="250" />
        <di:waypoint x="1180" y="250" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="950" y="228" width="105" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="sal_e7_di" bpmnElement="sal_e7">
        <di:waypoint x="1330" y="250" />
        <di:waypoint x="1432" y="250" />
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;

// ─── Preset 4: Antragsprüfung & Stammdatenanlage (Allgemein) ─────────────────
// Demonstriert: BPMN 2.0 Datenobjekte (DataObjectReference), Datenspeicher
// (DataStoreReference), Data Input/Output Associations & 2 Service Tasks.

const SUPPLIER_ONBOARDING_BPMN_XML = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
  xmlns:kmu="http://kmu-recommender.local/schema/bpmn/kmu"
  id="Definitions_Onboarding"
  targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:collaboration id="Collaboration_Onboarding">
    <bpmn:participant id="Participant_Onboarding" name="Antragsprüfung &amp; Stammdatenanlage (Allgemein)" processRef="Process_Onboarding" />
  </bpmn:collaboration>
  <bpmn:process id="Process_Onboarding" name="Antragsprüfung &amp; Stammdatenanlage" isExecutable="false">
    <bpmn:startEvent id="onb_1" name="Antrag eingegangen"
      kmu:subType="event_input"
      kmu:dataStructure="unstructured"
      kmu:frequencyPerDay="20"
      kmu:durationMinutes="2"
      kmu:errorTolerance="medium"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="3"
      kmu:knowledgeIntensity="2"
      kmu:taskComplexity="2"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:outgoing>onb_e1</bpmn:outgoing>
      <bpmn:messageEventDefinition id="MessageEventDefinition_onb1" />
    </bpmn:startEvent>

    <bpmn:userTask id="onb_2" name="Unterlagen prüfen"
      kmu:subType="manual_task"
      kmu:dataStructure="unstructured"
      kmu:frequencyPerDay="20"
      kmu:durationMinutes="18"
      kmu:errorTolerance="medium"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="4"
      kmu:knowledgeIntensity="4"
      kmu:taskComplexity="4"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:incoming>onb_e1</bpmn:incoming>
      <bpmn:outgoing>onb_e2</bpmn:outgoing>
      <bpmn:property id="Property_onb2" name="__targetRef_placeholder" />
      <bpmn:dataInputAssociation id="DataInputAssoc_onb2">
        <bpmn:sourceRef>DataObjRef_1</bpmn:sourceRef>
        <bpmn:targetRef>Property_onb2</bpmn:targetRef>
      </bpmn:dataInputAssociation>
    </bpmn:userTask>

    <bpmn:serviceTask id="onb_3" name="Daten automatisch prüfen"
      kmu:subType="info_system"
      kmu:dataStructure="structured"
      kmu:frequencyPerDay="20"
      kmu:durationMinutes="2"
      kmu:errorTolerance="medium"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="1"
      kmu:knowledgeIntensity="1"
      kmu:taskComplexity="1"
      kmu:empathyRequirement="1"
      kmu:slaMode="realtime">
      <bpmn:incoming>onb_e2</bpmn:incoming>
      <bpmn:outgoing>onb_e3</bpmn:outgoing>
      <bpmn:property id="Property_onb3" name="__targetRef_placeholder" />
      <bpmn:dataInputAssociation id="DataInputAssoc_onb3">
        <bpmn:sourceRef>DataStore_1</bpmn:sourceRef>
        <bpmn:targetRef>Property_onb3</bpmn:targetRef>
      </bpmn:dataInputAssociation>
      <bpmn:dataOutputAssociation id="DataOutputAssoc_onb3">
        <bpmn:targetRef>DataObjRef_2</bpmn:targetRef>
      </bpmn:dataOutputAssociation>
    </bpmn:serviceTask>

    <bpmn:exclusiveGateway id="onb_4" name="Prüfung auffällig?"
      kmu:subType="decision_branch"
      kmu:dataStructure="structured"
      kmu:frequencyPerDay="20"
      kmu:durationMinutes="2"
      kmu:errorTolerance="critical_zero_tolerance"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="1"
      kmu:knowledgeIntensity="2"
      kmu:taskComplexity="2"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:incoming>onb_e3</bpmn:incoming>
      <bpmn:outgoing>onb_e4</bpmn:outgoing>
      <bpmn:outgoing>onb_e6</bpmn:outgoing>
    </bpmn:exclusiveGateway>

    <bpmn:userTask id="onb_5" name="Manuelle Freigabe"
      kmu:subType="approval"
      kmu:dataStructure="semi_structured"
      kmu:frequencyPerDay="6"
      kmu:durationMinutes="12"
      kmu:errorTolerance="critical_zero_tolerance"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="4"
      kmu:knowledgeIntensity="4"
      kmu:taskComplexity="4"
      kmu:empathyRequirement="4"
      kmu:slaMode="batch">
      <bpmn:incoming>onb_e4</bpmn:incoming>
      <bpmn:outgoing>onb_e5</bpmn:outgoing>
    </bpmn:userTask>

    <bpmn:serviceTask id="onb_6" name="Stammdaten anlegen"
      kmu:subType="info_system"
      kmu:dataStructure="structured"
      kmu:frequencyPerDay="20"
      kmu:durationMinutes="3"
      kmu:errorTolerance="critical_zero_tolerance"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="1"
      kmu:knowledgeIntensity="1"
      kmu:taskComplexity="2"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch">
      <bpmn:incoming>onb_e5</bpmn:incoming>
      <bpmn:incoming>onb_e6</bpmn:incoming>
      <bpmn:outgoing>onb_e7</bpmn:outgoing>
      <bpmn:property id="Property_onb6" name="__targetRef_placeholder" />
      <bpmn:dataInputAssociation id="DataInputAssoc_onb6">
        <bpmn:sourceRef>DataObjRef_2</bpmn:sourceRef>
        <bpmn:targetRef>Property_onb6</bpmn:targetRef>
      </bpmn:dataInputAssociation>
      <bpmn:dataOutputAssociation id="DataOutputAssoc_onb6">
        <bpmn:targetRef>DataStore_2</bpmn:targetRef>
      </bpmn:dataOutputAssociation>
    </bpmn:serviceTask>

    <bpmn:endEvent id="onb_end" name="Vorgang abgeschlossen">
      <bpmn:incoming>onb_e7</bpmn:incoming>
    </bpmn:endEvent>

    <bpmn:dataObjectReference id="DataObjRef_1" name="Antragsunterlagen" dataObjectRef="DataObj_1" />
    <bpmn:dataObject id="DataObj_1" />

    <bpmn:dataObjectReference id="DataObjRef_2" name="Prüfergebnis" dataObjectRef="DataObj_2" />
    <bpmn:dataObject id="DataObj_2" />

    <bpmn:dataStoreReference id="DataStore_1" name="Prüfdatenbank"
      kmu:subType="info_system"
      kmu:dataStructure="structured"
      kmu:frequencyPerDay="20"
      kmu:durationMinutes="1"
      kmu:errorTolerance="medium"
      kmu:dataSensitivity="internal"
      kmu:determinismLevel="1"
      kmu:knowledgeIntensity="2"
      kmu:taskComplexity="1"
      kmu:empathyRequirement="1"
      kmu:slaMode="realtime" />

    <bpmn:dataStoreReference id="DataStore_2" name="Stammdatenbank"
      kmu:subType="info_system"
      kmu:dataStructure="structured"
      kmu:frequencyPerDay="20"
      kmu:durationMinutes="2"
      kmu:errorTolerance="critical_zero_tolerance"
      kmu:dataSensitivity="strictly_confidential_pii"
      kmu:determinismLevel="1"
      kmu:knowledgeIntensity="1"
      kmu:taskComplexity="1"
      kmu:empathyRequirement="1"
      kmu:slaMode="batch" />

    <bpmn:sequenceFlow id="onb_e1" sourceRef="onb_1" targetRef="onb_2" />
    <bpmn:sequenceFlow id="onb_e2" sourceRef="onb_2" targetRef="onb_3" />
    <bpmn:sequenceFlow id="onb_e3" sourceRef="onb_3" targetRef="onb_4" />
    <bpmn:sequenceFlow id="onb_e4" name="Ja" sourceRef="onb_4" targetRef="onb_5" />
    <bpmn:sequenceFlow id="onb_e5" name="Freigegeben" sourceRef="onb_5" targetRef="onb_6" />
    <bpmn:sequenceFlow id="onb_e6" name="Nein" sourceRef="onb_4" targetRef="onb_6" />
    <bpmn:sequenceFlow id="onb_e7" sourceRef="onb_6" targetRef="onb_end" />
  </bpmn:process>

  <bpmndi:BPMNDiagram id="BPMNDiagram_Onboarding">
    <bpmndi:BPMNPlane id="BPMNPlane_Onboarding" bpmnElement="Collaboration_Onboarding">
      <bpmndi:BPMNShape id="Participant_Onboarding_di" bpmnElement="Participant_Onboarding" isHorizontal="true">
        <dc:Bounds x="140" y="70" width="1340" height="420" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="onb_1_di" bpmnElement="onb_1">
        <dc:Bounds x="200" y="222" width="36" height="36" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="168" y="266" width="100" height="27" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="onb_2_di" bpmnElement="onb_2">
        <dc:Bounds x="300" y="200" width="156" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="onb_3_di" bpmnElement="onb_3">
        <dc:Bounds x="534" y="200" width="156" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="onb_4_di" bpmnElement="onb_4" isMarkerVisible="true">
        <dc:Bounds x="765" y="215" width="50" height="50" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="748" y="190" width="84" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="onb_5_di" bpmnElement="onb_5">
        <dc:Bounds x="870" y="350" width="164" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="onb_6_di" bpmnElement="onb_6">
        <dc:Bounds x="1144" y="200" width="156" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="onb_end_di" bpmnElement="onb_end">
        <dc:Bounds x="1382" y="222" width="36" height="36" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="1354" y="266" width="92" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="DataObjRef_1_di" bpmnElement="DataObjRef_1">
        <dc:Bounds x="360" y="102" width="36" height="50" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="320" y="82" width="116" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="DataObjRef_2_di" bpmnElement="DataObjRef_2">
        <dc:Bounds x="934" y="102" width="36" height="50" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="900" y="82" width="104" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="DataStore_1_di" bpmnElement="DataStore_1">
        <dc:Bounds x="587" y="365" width="50" height="50" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="552" y="422" width="120" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="DataStore_2_di" bpmnElement="DataStore_2">
        <dc:Bounds x="1230" y="102" width="50" height="50" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="1190" y="82" width="130" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="onb_e1_di" bpmnElement="onb_e1">
        <di:waypoint x="236" y="240" />
        <di:waypoint x="300" y="240" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="onb_e2_di" bpmnElement="onb_e2">
        <di:waypoint x="456" y="240" />
        <di:waypoint x="534" y="240" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="onb_e3_di" bpmnElement="onb_e3">
        <di:waypoint x="690" y="240" />
        <di:waypoint x="765" y="240" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="onb_e4_di" bpmnElement="onb_e4">
        <di:waypoint x="790" y="265" />
        <di:waypoint x="790" y="390" />
        <di:waypoint x="870" y="390" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="798" y="318" width="56" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="onb_e5_di" bpmnElement="onb_e5">
        <di:waypoint x="1034" y="390" />
        <di:waypoint x="1222" y="390" />
        <di:waypoint x="1222" y="280" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="1098" y="368" width="66" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="onb_e6_di" bpmnElement="onb_e6">
        <di:waypoint x="815" y="240" />
        <di:waypoint x="1144" y="240" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="948" y="218" width="54" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="onb_e7_di" bpmnElement="onb_e7">
        <di:waypoint x="1300" y="240" />
        <di:waypoint x="1382" y="240" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="DataInputAssoc_onb2_di" bpmnElement="DataInputAssoc_onb2">
        <di:waypoint x="378" y="152" />
        <di:waypoint x="378" y="200" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="DataInputAssoc_onb3_di" bpmnElement="DataInputAssoc_onb3">
        <di:waypoint x="612" y="365" />
        <di:waypoint x="612" y="280" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="DataOutputAssoc_onb3_di" bpmnElement="DataOutputAssoc_onb3">
        <di:waypoint x="612" y="200" />
        <di:waypoint x="612" y="127" />
        <di:waypoint x="934" y="127" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="DataInputAssoc_onb6_di" bpmnElement="DataInputAssoc_onb6">
        <di:waypoint x="970" y="127" />
        <di:waypoint x="1180" y="127" />
        <di:waypoint x="1180" y="200" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="DataOutputAssoc_onb6_di" bpmnElement="DataOutputAssoc_onb6">
        <di:waypoint x="1255" y="200" />
        <di:waypoint x="1255" y="152" />
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;

// ─── Export All Presets ──────────────────────────────────────────────────────

export const PROCESS_PRESETS: ProcessPreset[] = [
  {
    id: 'invoice',
    title: 'Rechnungseingang & ERP-Verbuchung',
    description: 'Finanzen (BPMN 2.0, K1–K11) — BPMS vs. RPA, RAG + HITL (A4/A5), Bottleneck Relocation & PII-Gate',
    icon: 'Receipt',
    bpmnXml: INVOICE_BPMN_XML,
  },
  {
    id: 'support',
    title: 'Technischer Kundenservice & Ticket-Triage',
    description: 'Support (BPMN 2.0, K1–K11) — Echtzeit-SLA, Multi-Agent RAG, 2nd-Level-Eskalation (Empathie A5)',
    icon: 'Headphones',
    bpmnXml: SUPPORT_BPMN_XML,
  },
  {
    id: 'sales',
    title: 'Angebotskalkulation & Sonderfreigabe',
    description: 'Vertrieb (BPMN 2.0, K1–K11) — Multi-Agent Kalkulation, RPA-Routing & Long-Tail-GF-Freigabe (R7)',
    icon: 'TrendingUp',
    bpmnXml: SALES_BPMN_XML,
  },
  {
    id: 'supplier_onboarding',
    title: 'Antragsprüfung & Stammdatenanlage',
    description: 'Allgemein (BPMN 2.0, K1–K11) — Mit Datenobjekten, Datenspeichern & 2 Service Tasks',
    icon: 'Database',
    bpmnXml: SUPPLIER_ONBOARDING_BPMN_XML,
  },
];
