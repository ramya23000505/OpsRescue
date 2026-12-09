import { createContext, useCallback, useContext, useMemo, useState, useEffect, useRef, type ReactNode } from 'react';
import { createInitialDemoState } from '../data/demoData';
import {
  DEMO_FALLBACK_ENABLED,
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
import type { DemoState, EventRecord, Incident, IncidentStatus } from '../types';

const STORAGE_KEY = 'opsrescue.golden-demo.v1';

function loadState(): DemoState {
  if (!DEMO_FALLBACK_ENABLED) return { events: [], incidents: [], timelines: {}, rules: {} };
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

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DemoState>(loadState);
  const [controlTower, setControlTower] = useState<ControlTowerDashboardResponse | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedEventId, setSelectedEventId] = useState(DEMO_FALLBACK_ENABLED ? 'EVT-9401' : '');
  const [selectedIncidentId, setSelectedIncidentId] = useState(DEMO_FALLBACK_ENABLED ? 'INC-1001' : '');
  const { user } = useAuth();
  const canAccessOperations = user?.role !== 'Delivery Partner';
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (!DEMO_FALLBACK_ENABLED) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The workspace remains usable for the current session if storage is unavailable.
    }
  }, [state]);

  const clearApiError = useCallback(() => setApiError(null), []);

  const refresh = useCallback(async () => {
    if (!user || !canAccessOperations) return;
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
  }, [user, canAccessOperations]);

  const loadIncidentTimeline = useCallback(async (id: string) => {
    if (!user || !canAccessOperations || !id) return;
    try {
      const detail = await apiGetIncidentDetail(id);
      const entries = mapTimelineEntries(detail);
      if (entries.length > 0) {
        setState((prev) => ({
          ...prev,
          timelines: { ...prev.timelines, [id]: entries },
        }));
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to load incident timeline.');
    }
  }, [user, canAccessOperations]);

  // Automatically hydrate from live API on login / mount
  useEffect(() => {
    if (user && canAccessOperations) {
      void refresh();
    }
  }, [user, canAccessOperations, refresh]);

  // Auto-fetch live incident timeline when selectedIncidentId changes
  useEffect(() => {
    if (user && canAccessOperations && selectedIncidentId) {
      void loadIncidentTimeline(selectedIncidentId);
    }
  }, [user, canAccessOperations, selectedIncidentId, loadIncidentTimeline]);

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
      return normalized.id;
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to escalate event.');
      return undefined;
    }
  }, [refresh]);

  const setIncidentStatus = useCallback(async (id: string, status: IncidentStatus) => {
    try {
      await apiUpdateIncidentStatus(id, status);
      await Promise.all([refresh(), loadIncidentTimeline(id)]);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to update incident status.');
    }
  }, [refresh, loadIncidentTimeline]);

  const addNote = useCallback(async (id: string, note: string) => {
    try {
      await apiAddIncidentNote(id, note);
      await loadIncidentTimeline(id);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to save investigation note.');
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
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to create incident.');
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
