import { createContext, useCallback, useContext, useMemo, useState, useEffect, type ReactNode } from 'react';
import { createInitialDemoState } from '../data/demoData';
import { ApiError, HUB_DATA_EVENT, apiGetControlTowerSummary, apiGetEvents, apiGetIncidents } from '../services/api';
import { useAuth } from './AuthContext';
import type { DemoState, EventRecord, Incident, IncidentStatus, TimelineEntry } from '../types';

const STORAGE_KEY = 'opsrescue.golden-demo.v1';

function loadState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<DemoState> & { user?: unknown };
      const savedWorkspace = { ...saved };
      delete savedWorkspace.user;
      const initial = createInitialDemoState();
      return {
        ...initial,
        ...savedWorkspace,
        events: Array.isArray(savedWorkspace.events) ? savedWorkspace.events : initial.events,
        incidents: Array.isArray(savedWorkspace.incidents) ? savedWorkspace.incidents : initial.incidents,
        timelines: savedWorkspace.timelines ?? initial.timelines,
        rules: savedWorkspace.rules ?? initial.rules,
      };
    }
  } catch {
    // A malformed local cache is safely replaced by the seeded workspace data.
  }
  return createInitialDemoState();
}

interface AppContextValue {
  state: DemoState;
  globalSearch: string;
  setGlobalSearch: (value: string) => void;
  selectedEventId: string;
  setSelectedEventId: (id: string) => void;
  selectedIncidentId: string;
  setSelectedIncidentId: (id: string) => void;
  refreshError: string | null;
  clearRefreshError: () => void;
  refresh: () => Promise<void>;
  createEvent: (event: EventRecord) => void;
  triageEvent: (id: string) => void;
  escalateEvent: (id: string) => string | undefined;
  setIncidentStatus: (id: string, status: IncidentStatus) => void;
  addNote: (id: string, note: string) => void;
  createIncident: (incident: Incident) => void;
  toggleRule: (rule: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function currentTime(): string {
  return new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(new Date());
}

function timelineItem(title: string, detail: string, tone: TimelineEntry['tone'] = 'default'): TimelineEntry {
  return { id: `tl-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`, time: currentTime(), title, detail, tone };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DemoState>(loadState);
  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedEventId, setSelectedEventId] = useState('EVT-9401');
  const [selectedIncidentId, setSelectedIncidentId] = useState('INC-1001');
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const { user } = useAuth();

  const clearRefreshError = useCallback(() => setRefreshError(null), []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The workspace remains usable for the current session if storage is unavailable.
    }
  }, [state]);

  const refresh = useCallback(async () => {
    try {
      const [summary, events, incidents] = await Promise.all([
        apiGetControlTowerSummary({}),
        apiGetEvents(state.events),
        apiGetIncidents(state.incidents),
      ]);
      const connected = summary.source === 'api' || events.source === 'api' || incidents.source === 'api';
      if (connected) {
        setState((current) => ({
          ...current,
          events: events.source === 'api' && Array.isArray(events.data) ? events.data : current.events,
          incidents: incidents.source === 'api' && Array.isArray(incidents.data) ? incidents.data : current.incidents,
        }));
      }
      setRefreshError(null);
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return;
      setRefreshError(error instanceof Error ? error.message : 'Operational data refresh failed.');
    }
  }, [state.events, state.incidents]);

  useEffect(() => {
    const refreshFromHubEvent = () => { void refresh(); };
    window.addEventListener(HUB_DATA_EVENT, refreshFromHubEvent);
    return () => window.removeEventListener(HUB_DATA_EVENT, refreshFromHubEvent);
  }, [refresh]);

  const createEvent = useCallback((event: EventRecord) => {
    setState((current) => ({ ...current, events: [event, ...current.events] }));
    setSelectedEventId(event.id);
  }, []);

  const triageEvent = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      events: current.events.map((event) => event.id === id ? { ...event, status: 'Triaged' } : event),
    }));
    setSelectedEventId(id);
  }, []);

  const escalateEvent = useCallback((id: string) => {
    const event = state.events.find((entry) => entry.id === id);
    if (!event) return undefined;
    const existing = state.incidents.find((entry) => entry.id === event.incidentId || entry.eventId === event.id);
    if (existing) {
      setSelectedIncidentId(existing.id);
      setState((current) => ({ ...current, events: current.events.map((entry) => entry.id === id ? { ...entry, status: 'Escalated', incidentId: existing.id } : entry) }));
      return existing.id;
    }
    const idSuffix = String(Date.now()).slice(-4);
    const incidentId = `INC-${idSuffix}`;
    const incident: Incident = {
      id: incidentId,
      title: event.title,
      shipmentId: event.shipmentId,
      route: event.route,
      severity: event.severity,
      status: 'Active Triage',
      eventId: event.id,
      type: event.title,
      carrier: 'Carrier assignment pending',
      driver: 'Awaiting confirmation',
      vehicle: '—',
      cargo: event.cargo,
      cargoValue: 'Pending assessment',
      contractualRisk: 'Pending assessment',
      targetSla: 'To be confirmed',
      slaBuffer: 'Under review',
      createdAt: currentTime(),
      updatedAt: currentTime(),
      rootCause: 'Initial investigation pending.',
    };
    setState((current) => ({
      ...current,
      incidents: [incident, ...current.incidents],
      events: current.events.map((entry) => entry.id === id ? { ...entry, status: 'Escalated', incidentId } : entry),
      timelines: { ...current.timelines, [incidentId]: [timelineItem('Incident Created', `Escalated from ${event.id}.`, 'warning')] },
    }));
    setSelectedIncidentId(incidentId);
    return incidentId;
  }, [state.events, state.incidents]);

  const setIncidentStatus = useCallback((id: string, status: IncidentStatus) => {
    setState((current) => ({
      ...current,
      incidents: current.incidents.map((incident) => incident.id === id ? { ...incident, status, updatedAt: currentTime() } : incident),
      timelines: {
        ...current.timelines,
        [id]: [...(current.timelines[id] ?? []), timelineItem(`Status changed to ${status}`, `Workflow updated by ${user?.fullName ?? 'an operations user'}.`, status === 'Resolved' ? 'success' : status === 'Mitigating' ? 'warning' : 'default')],
      },
    }));
  }, [user?.fullName]);

  const addNote = useCallback((id: string, note: string) => {
    setState((current) => ({
      ...current,
      incidents: current.incidents.map((incident) => incident.id === id ? { ...incident, updatedAt: currentTime() } : incident),
      timelines: {
        ...current.timelines,
        [id]: [...(current.timelines[id] ?? []), timelineItem('Investigation Note', note, 'default')],
      },
    }));
  }, []);

  const createIncident = useCallback((incident: Incident) => {
    setState((current) => ({
      ...current,
      incidents: [incident, ...current.incidents],
      timelines: { ...current.timelines, [incident.id]: [timelineItem('Manual Incident Declared', 'Incident entered by an operations user.', 'warning')] },
    }));
    setSelectedIncidentId(incident.id);
  }, []);

  const toggleRule = useCallback((rule: string) => {
    setState((current) => ({ ...current, rules: { ...current.rules, [rule]: !current.rules[rule] } }));
  }, []);

  const value = useMemo<AppContextValue>(() => ({
    state, globalSearch, setGlobalSearch, selectedEventId, setSelectedEventId,
    refreshError, clearRefreshError,
    selectedIncidentId, setSelectedIncidentId, refresh, createEvent, triageEvent,
    escalateEvent, setIncidentStatus, addNote, createIncident, toggleRule,
  }), [state, globalSearch, selectedEventId, selectedIncidentId, refreshError, clearRefreshError, refresh, createEvent, triageEvent, escalateEvent, setIncidentStatus, addNote, createIncident, toggleRule]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}
