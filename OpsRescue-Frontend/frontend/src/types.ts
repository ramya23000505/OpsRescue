import type { UserRole } from './types/auth';

export type Role = UserRole;
export type Severity = 'P1 CRITICAL' | 'P2 HIGH' | 'P3 MEDIUM' | 'P4 LOW';
export type IncidentStatus = 'Active Triage' | 'Action Required' | 'Investigating' | 'Mitigating' | 'Dispatched' | 'Pending Approval' | 'Resolved';
export type EventStatus = 'Active Triage' | 'Pending Triage' | 'Triaged' | 'Escalated';

export interface EventRecord {
  id: string;
  time: string;
  timestamp?: string;
  title: string;
  shipmentId: string;
  cargo: string;
  quantity: string;
  route: string;
  severity: Severity;
  status: EventStatus;
  origin: string;
  rule: string;
  incidentId?: string;
}

export interface DetectionRule {
  id: number;
  ruleCode: string;
  name: string;
  description: string;
  scope: string;
  thresholdLabel: string;
  keywordsCsv: string;
  defaultSeverity: string;
  isActive: boolean;
  updatedAt: string;
}

export interface Incident {
  id: string;
  title: string;
  shipmentId: string;
  route: string;
  severity: Severity;
  status: IncidentStatus;
  eventId: string;
  originEventId?: string;
  type: string;
  carrier: string;
  driver: string;
  vehicle: string;
  cargo: string;
  cargoValue: string;
  contractualRisk: string;
  targetSla: string;
  slaBuffer: string;
  createdAt: string;
  updatedAt?: string;
  rootCause: string;
}

export interface TimelineEntry {
  id: string;
  time: string;
  title: string;
  detail: string;
  tone: 'default' | 'success' | 'warning' | 'critical';
}

export interface DemoState {
  events: EventRecord[];
  incidents: Incident[];
  timelines: Record<string, TimelineEntry[]>;
  rules: Record<string, boolean>;
}
