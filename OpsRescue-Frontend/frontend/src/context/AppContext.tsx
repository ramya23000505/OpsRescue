import { createContext, useCallback, useContext, useMemo, useState, useEffect, useRef, type ReactNode } from 'react';
import { createInitialDemoState } from '../data/demoData';
import {
  SIGNALR_REFRESH_EVENT,
  apiAddIncidentNote,
  apiCreateEvent,
  apiCreateIncident,
  apiEscalateEvent,
  apiGetControlTowerSummary,
  apiGetEvents,
  apiGetIncidentDetail,
  apiGetIncidents,
  apiTriageEvent,
  apiUpdateIncidentStatus,
  mapTimelineEntries,
  normalizeIncident,
  type ControlTowerDashboardResponse,
} from '../services/api';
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
      const rawIncidents = Array.isArray(savedWorkspace.incidents) ? savedWorkspace.incidents : initial.incidents;
      const healedIncidents = rawIncidents.map((inc) => normalizeIncident(inc, initial.incidents));

      return {
        ...initial,
        ...savedWorkspace,
        events: Array.isArray(savedWorkspace.events) ? savedWorkspace.events : initial.events,
        incidents: healedIncidents,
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
  controlTower: ControlTowerDashboardResponse | null;
  apiError: string | null;
  clearApiError: () => void;
  globalSearch: string;
  setGlobalSearch: (value: string) => void;
  selectedEventId: string;
  setSelectedEventId: (id: string) => void;
  selectedIncidentId: string;
  setSelectedIncidentId: (id: string) => void;
  refresh: () => Promise<void>;
  loadIncidentTimeline: (id: string) => Promise<void>;
  createEvent: (event: EventRecord) => Promise<void>;
  triageEvent: (id: string) => Promise<void>;
  escalateEvent: (id: string) => Promise<string | undefined>;
  setIncidentStatus: (id: string, status: IncidentStatus) => Promise<void>;
  addNote: (id: string, note: string) => Promise<void>;
  createIncident: (incident: Incident) => Promise<void>;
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
  const [controlTower, setControlTower] = useState<ControlTowerDashboardResponse | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedEventId, setSelectedEventId] = useState('EVT-9401');
  const [selectedIncidentId, setSelectedIncidentId] = useState('INC-1001');
  const { user } = useAuth();
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The workspace remains usable for the current session if storage is unavailable.
    }
  }, [state]);

  const clearApiError = useCallback(() => setApiError(null), []);

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const current = stateRef.current;
      const [summary, events, incidents] = await Promise.all([
        apiGetControlTowerSummary(null),
        apiGetEvents(current.events),
        apiGetIncidents(current.incidents),
      ]);

      const firstError = summary.errorMessage ?? events.errorMessage ?? incidents.errorMessage ?? null;
      setApiError(firstError);

      if (summary.source === 'api' && summary.data) {
        setControlTower(summary.data);
      }

      if (events.source === 'api' || incidents.source === 'api') {
        setState((prev) => ({
          ...prev,
          events: events.source === 'api' && Array.isArray(events.data) ? events.data : prev.events,
          incidents: incidents.source === 'api' && Array.isArray(incidents.data) ? incidents.data : prev.incidents,
        }));
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to refresh live operational data.');
    }
  }, [user]);

  const loadIncidentTimeline = useCallback(async (id: string) => {
    if (!user || !id) return;
    try {
      const detail = await apiGetIncidentDetail(id);
      const entries = mapTimelineEntries(detail);
      if (entries.length > 0) {
        setState((prev) => ({
          ...prev,
          timelines: { ...prev.timelines, [id]: entries },
        }));
      }
    } catch {
      // Keep cached timeline if detail fetch fails
    }
  }, [user]);

  // Automatically hydrate from live API on login / mount
  useEffect(() => {
    if (user) {
      void refresh();
    }
  }, [user, refresh]);

  // Auto-fetch live incident timeline when selectedIncidentId changes
  useEffect(() => {
    if (user && selectedIncidentId) {
      void loadIncidentTimeline(selectedIncidentId);
    }
  }, [user, selectedIncidentId, loadIncidentTimeline]);

  // Subscribe to SignalR live updates to refresh state automatically
  useEffect(() => {
    const onSignalR = () => {
      void refresh();
      if (selectedIncidentId) {
        void loadIncidentTimeline(selectedIncidentId);
      }
    };
    window.addEventListener(SIGNALR_REFRESH_EVENT, onSignalR);
    return () => window.removeEventListener(SIGNALR_REFRESH_EVENT, onSignalR);
  }, [refresh, loadIncidentTimeline, selectedIncidentId]);

  const createEvent = useCallback(async (event: EventRecord) => {
    try {
      const created = await apiCreateEvent({
        title: event.title,
        shipmentId: event.shipmentId,
        route: event.route,
        cargo: event.cargo,
        quantity: event.quantity,
        severity: event.severity,
      });
      setState((current) => ({ ...current, events: [created, ...current.events] }));
      setSelectedEventId(created.id);
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to create event on server.');
      setState((current) => ({ ...current, events: [event, ...current.events] }));
      setSelectedEventId(event.id);
    }
  }, []);

  const triageEvent = useCallback(async (id: string) => {
    try {
      const updated = await apiTriageEvent(id);
      setState((current) => ({
        ...current,
        events: current.events.map((event) => event.id === id ? updated : event),
      }));
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to update event triage status.');
      setState((current) => ({
        ...current,
        events: current.events.map((event) => event.id === id ? { ...event, status: 'Triaged' } : event),
      }));
    }
    setSelectedEventId(id);
  }, []);

  const escalateEvent = useCallback(async (id: string) => {
    const event = stateRef.current.events.find((entry) => entry.id === id);
    if (!event) return undefined;
    try {
      const result = await apiEscalateEvent(id);
      const normalized = normalizeIncident(result.incident, stateRef.current.incidents);
      await refresh();
      setSelectedIncidentId(normalized.id);
      setApiError(null);
      return normalized.id;
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to escalate event.');
      const existing = stateRef.current.incidents.find((entry) => entry.id === event.incidentId || entry.eventId === event.id);
      if (existing) {
        setSelectedIncidentId(existing.id);
        return existing.id;
      }
      return undefined;
    }
  }, [refresh]);

  const setIncidentStatus = useCallback(async (id: string, status: IncidentStatus) => {
    try {
      await apiUpdateIncidentStatus(id, status);
      await Promise.all([refresh(), loadIncidentTimeline(id)]);
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to update incident status.');
      setState((current) => ({
        ...current,
        incidents: current.incidents.map((incident) => incident.id === id ? { ...incident, status, updatedAt: currentTime() } : incident),
        timelines: {
          ...current.timelines,
          [id]: [...(current.timelines[id] ?? []), timelineItem(`Status changed to ${status}`, `Workflow updated by ${user?.fullName ?? 'an operations user'}.`, status === 'Resolved' ? 'success' : status === 'Mitigating' ? 'warning' : 'default')],
        },
      }));
    }
  }, [refresh, loadIncidentTimeline, user?.fullName]);

  const addNote = useCallback(async (id: string, note: string) => {
    try {
      await apiAddIncidentNote(id, note);
      await loadIncidentTimeline(id);
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to save investigation note.');
      setState((current) => ({
        ...current,
        incidents: current.incidents.map((incident) => incident.id === id ? { ...incident, updatedAt: currentTime() } : incident),
        timelines: {
          ...current.timelines,
          [id]: [...(current.timelines[id] ?? []), timelineItem('Investigation Note', note, 'default')],
        },
      }));
    }
  }, [loadIncidentTimeline]);

  const createIncident = useCallback(async (incident: Incident) => {
    try {
      const created = await apiCreateIncident({
        title: incident.title,
        shipmentId: incident.shipmentId,
        route: incident.route,
        severity: incident.severity,
      });
      await refresh();
      setSelectedIncidentId(created.id);
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to create incident.');
      setState((current) => ({
        ...current,
        incidents: [incident, ...current.incidents],
        timelines: { ...current.timelines, [incident.id]: [timelineItem('Manual Incident Declared', 'Incident entered by an operations user.', 'warning')] },
      }));
      setSelectedIncidentId(incident.id);
    }
  }, [refresh]);

  const toggleRule = useCallback((rule: string) => {
    setState((current) => ({ ...current, rules: { ...current.rules, [rule]: !current.rules[rule] } }));
  }, []);

  const value = useMemo<AppContextValue>(() => ({
    state, controlTower, apiError, clearApiError, globalSearch, setGlobalSearch,
    selectedEventId, setSelectedEventId, selectedIncidentId, setSelectedIncidentId,
    refresh, loadIncidentTimeline, createEvent, triageEvent, escalateEvent,
    setIncidentStatus, addNote, createIncident, toggleRule,
  }), [
    state, controlTower, apiError, clearApiError, globalSearch, selectedEventId,
    selectedIncidentId, refresh, loadIncidentTimeline, createEvent, triageEvent,
    escalateEvent, setIncidentStatus, addNote, createIncident, toggleRule,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useAuth/useApp must be used inside AppProvider');
  return value;
}
