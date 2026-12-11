import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr';
import type { DetectionRule, EventRecord, Incident, IncidentStatus, TimelineEntry } from '../types';
import {
    DEFAULT_ROLE_FIELDS,
    ROLE_DASHBOARD_ENDPOINTS,
    type AuthResponse,
    type LoginPayload,
    type RegisterPayload,
    type RegistrationRequest,
    type RoleFieldsResponse,
    type UserRole,
} from '../types/auth';

export const TOKEN_STORAGE_KEY = 'opsrescue_token';
export const API_STATUS_EVENT = 'opsrescue:api-status';
export const SESSION_EXPIRED_EVENT = 'opsrescue:session-expired';
export const ACCESS_DENIED_EVENT = 'opsrescue:access-denied';
export const SIGNALR_REFRESH_EVENT = 'opsrescue:signalr-refresh';
export type ApiConnectionStatus = 'idle' | 'checking' | 'connected' | 'offline';

export const DEMO_FALLBACK_ENABLED = import.meta.env.VITE_ENABLE_DEMO_FALLBACK === 'true';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL?.trim() || '/api').replace(/\/+$/, '');

function hubUrl(path: string): string {
    const apiUrl = new URL(API_BASE_URL, window.location.origin);
    const apiPath = apiUrl.pathname.replace(/\/+$/, '');
    const rootPath = apiPath.endsWith('/api') ? apiPath.slice(0, -'/api'.length) : apiPath;
    const hubPath = path.startsWith('/') ? path : `/${path}`;
    return `${apiUrl.origin}${rootPath}${hubPath}`;
}

export interface ApiResult<T> {
    data: T;
    source: 'api' | 'demo';
    errorMessage?: string;
}

export class ApiError extends Error {
    constructor(public readonly status: number, message: string) {
        super(message);
        this.name = 'ApiError';
    }
}

function notifyApiStatus(status: ApiConnectionStatus): void {
    window.dispatchEvent(new CustomEvent<ApiConnectionStatus>(API_STATUS_EVENT, { detail: status }));
}

function readErrorMessage(body: unknown, status: number): string {
    if (body && typeof body === 'object') {
        const value = body as Record<string, unknown>;
        const directMessage = value.message ?? value.title ?? value.detail ?? value.error ?? value.Message;
        if (typeof directMessage === 'string' && directMessage.trim()) return directMessage;
        if (value.errors && typeof value.errors === 'object') {
            const messages = Object.values(value.errors as Record<string, unknown>).flatMap((entry) => Array.isArray(entry) ? entry : [entry]);
            const firstMessage = messages.find((entry): entry is string => typeof entry === 'string');
            if (firstMessage) return firstMessage;
        }
    }
    if (status === 502 || status === 503 || status === 504 || (status === 500 && !body)) {
        return 'Backend API offline or unreachable. Check the API base URL and reverse-proxy configuration.';
    }
    return `Request failed (${status}).`;
}

async function requestJson<T>(path: string, init: RequestInit = {}, authenticated = true): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

    if (authenticated) {
        const token = localStorage.getItem(TOKEN_STORAGE_KEY);
        if (token) headers.set('Authorization', `Bearer ${token}`);
    }

    let response: Response;
    try {
        response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
            ...init,
            headers,
        });
    } catch {
        notifyApiStatus('offline');
        throw new ApiError(0, 'Backend API offline. Check the API base URL and ensure the backend is running.');
    }

    const responseText = await response.text();
    let body: unknown;
    if (responseText) {
        try {
            body = JSON.parse(responseText) as unknown;
        } catch {
            body = responseText;
        }
    }

    const isProxyOffline = response.status === 502 || response.status === 503 || response.status === 504
        || (response.status === 500 && (typeof body !== 'object' || body === null));

    if (isProxyOffline) {
        notifyApiStatus('offline');
        throw new ApiError(response.status, `Backend API offline or unreachable (proxy returned ${response.status}). Check the API base URL and reverse proxy.`);
    }

    notifyApiStatus('connected');

    if (response.status === 401) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
        const message = readErrorMessage(body, response.status);
        throw new ApiError(401, message === `Request failed (${response.status}).` ? 'Your session has expired. Sign in again.' : message);
    }
    if (response.status === 403) {
        const message = readErrorMessage(body, response.status);
        const accessMessage = message === `Request failed (${response.status}).` ? 'Access Denied: your account is not authorized for this resource.' : `Access Denied: ${message}`;
        window.dispatchEvent(new CustomEvent<string>(ACCESS_DENIED_EVENT, { detail: accessMessage }));
        throw new ApiError(403, accessMessage);
    }
    if (!response.ok) throw new ApiError(response.status, readErrorMessage(body, response.status));
    return body as T;
}

async function requestWithFallback<T>(path: string, fallback: T): Promise<ApiResult<T>> {
    try {
        return { data: await requestJson<T>(path), source: 'api' };
    } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) throw error;
        if (!DEMO_FALLBACK_ENABLED) throw error;
        return {
            data: fallback,
            source: 'demo',
            errorMessage: error instanceof Error ? error.message : 'Unable to reach OpsRescue API.',
        };
    }
}

export const apiLogin = (payload: LoginPayload) =>
    requestJson<AuthResponse>('/Auth/login', { method: 'POST', body: JSON.stringify(payload) }, false);

export const apiRegister = (payload: RegisterPayload) =>
    requestJson<AuthResponse>('/Auth/register', { method: 'POST', body: JSON.stringify(payload) }, false);

export const apiGetRoleFields = async (): Promise<RoleFieldsResponse> => {
    try {
        const response = await requestJson<RoleFieldsResponse>('/Auth/roles/fields', {}, false);
        const knownRoles = Object.fromEntries(
            Object.entries(DEFAULT_ROLE_FIELDS.roles).map(([role, fallbackFields]) => {
                const responseFields = response.roles?.[role as UserRole];
                return [role, Array.isArray(responseFields) ? responseFields : fallbackFields];
            }),
        ) as RoleFieldsResponse['roles'];
        return {
            commonFields: DEFAULT_ROLE_FIELDS.commonFields,
            roles: knownRoles,
        };
    } catch {
        return DEFAULT_ROLE_FIELDS;
    }
};

export const apiGetMe = () => requestJson<AuthResponse>('/Auth/me');
export const apiGetRoleDashboard = (role: UserRole) => requestJson<unknown>(ROLE_DASHBOARD_ENDPOINTS[role]);

export const apiGetRegistrationRequests = (status = 'Pending') =>
    requestJson<RegistrationRequest[]>(`/Admin/registration-requests?status=${encodeURIComponent(status)}`);

export const apiDecideRegistrationRequest = (userId: number, decision: 'Approved' | 'Rejected') =>
    requestJson<RegistrationRequest>(`/Admin/registration-requests/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
    });

export function normalizeIncident(raw: any, fallbackList: Incident[] = []): Incident {
    if (!raw || typeof raw !== 'object') throw new ApiError(502, 'The incidents API returned an invalid incident record.');
    const rawId = raw.id ?? raw.incidentId;
    const fallback = typeof rawId === 'string' ? fallbackList.find((item) => item.id === rawId) : undefined;
    const id = typeof rawId === 'string' && rawId.trim() ? rawId.trim() : fallback?.id;
    if (!id) throw new ApiError(502, 'The incidents API returned a record without an incident ID.');

    return {
        id,
        title: raw.title ?? raw.incidentType ?? fallback?.title ?? `Incident ${id}`,
        shipmentId: raw.shipmentId ?? fallback?.shipmentId ?? '—',
        route: raw.route ?? fallback?.route ?? '—',
        severity: (raw.severity ?? fallback?.severity ?? 'Unknown') as Incident['severity'],
        status: (raw.status ?? fallback?.status ?? 'Unknown') as IncidentStatus,
        eventId: raw.eventId ?? fallback?.eventId ?? '',
        originEventId: raw.originEventId ?? raw.eventId ?? fallback?.originEventId,
        type: raw.type ?? raw.incidentType ?? fallback?.type ?? 'Incident',
        carrier: raw.carrier ?? fallback?.carrier ?? '—',
        driver: raw.driver ?? fallback?.driver ?? '—',
        vehicle: raw.vehicle ?? fallback?.vehicle ?? '—',
        cargo: raw.cargo ?? fallback?.cargo ?? '—',
        cargoValue: raw.cargoValueFormatted ?? raw.cargoValue ?? fallback?.cargoValue ?? '—',
        contractualRisk: raw.liquidatedPenaltyFormatted ?? raw.contractualRisk ?? fallback?.contractualRisk ?? '—',
        targetSla: raw.targetSla ?? fallback?.targetSla ?? '—',
        slaBuffer: raw.remainingSlaBufferFormatted ?? raw.slaBuffer ?? fallback?.slaBuffer ?? '—',
        createdAt: typeof raw.createdAt === 'string'
            ? raw.createdAt
            : (fallback?.createdAt ?? '—'),
        updatedAt: raw.updatedAt,
        rootCause: raw.rootCause ?? fallback?.rootCause ?? 'No root-cause details supplied by the API.',
    };
}

export interface ControlTowerDashboardResponse {
    kpis: {
        totalActiveDisruptions: number;
        criticalP1Count: number;
        highP2Count: number;
        imminentSlaBreachesCount: number;
        totalRevenueAtRisk: number;
        totalRevenueAtRiskFormatted: string;
        pendingApprovalsCount: number;
        activeRecoveriesCount: number;
        averageTrustScorePct: number;
    };
    liveDisruptions: Array<{
        incidentId: string;
        incidentType: string;
        severity: string;
        status: string;
        remainingSlaBufferMinutes: number;
        remainingSlaBufferFormatted: string;
        liquidatedPenaltyFormatted: string;
        totalBlastRadius: number;
        affectedConsignees: number;
        assignedCarrier: string;
        createdAt: string;
    }>;
    fleetReadiness: Array<{
        partnerName: string;
        vehicleId: string;
        location: string;
        status: string;
        specialization: string;
        etaToCorridor: string;
    }>;
    slaDistribution: {
        criticalBreachRisk: number;
        elevatedRisk: number;
        managedRisk: number;
    };
    systemStatus: {
        operationalMode: string;
        signalRHubStatus: string;
        activeCausalEngine: string;
        lastSyncedAt: string;
    };
}

export interface IncidentDetailApiResponse {
    incidentId: string;
    timeline?: Array<{
        id: number;
        eventTimeFormatted: string;
        stage: string;
        title: string;
        description: string;
        severityBadge: string;
        source: string;
    }>;
}

export function mapTimelineEntries(detail: IncidentDetailApiResponse): TimelineEntry[] {
    if (!Array.isArray(detail.timeline)) return [];
    return detail.timeline.map((item) => {
        const badge = (item.severityBadge ?? '').toUpperCase();
        const tone: TimelineEntry['tone'] = badge.includes('CRITICAL')
            ? 'critical'
            : badge.includes('HIGH') || badge.includes('WARNING')
                ? 'warning'
                : badge.includes('OPTIMAL') || badge.includes('DISPATCHED') || badge.includes('RESOLVED')
                    ? 'success'
                    : 'default';
        return {
            id: String(item.id),
            time: item.eventTimeFormatted,
            title: item.title,
            detail: item.description,
            tone,
        };
    });
}

export const apiGetEvents = (fallback: EventRecord[]) => requestWithFallback<EventRecord[]>('/events', fallback);
export const apiCreateEvent = (payload: {
    title: string;
    shipmentId: string;
    route: string;
    cargo: string;
    quantity: string;
    severity: string;
}) => requestJson<EventRecord>('/events', { method: 'POST', body: JSON.stringify(payload) });
export const apiTriageEvent = (eventId: string) =>
    requestJson<EventRecord>(`/events/${encodeURIComponent(eventId)}/triage`, { method: 'PATCH' });
export const apiEscalateEvent = (eventId: string) =>
    requestJson<{ eventRecord: EventRecord; incident: unknown }>(`/events/${encodeURIComponent(eventId)}/escalate`, { method: 'POST' });
export const apiGetDetectionRules = () => requestJson<DetectionRule[]>('/events/rules');
export const apiToggleDetectionRule = (ruleCode: string) =>
    requestJson<DetectionRule>(`/events/rules/${encodeURIComponent(ruleCode)}/toggle`, { method: 'PUT' });
export const apiUpdateDetectionRule = (ruleCode: string, payload: Pick<DetectionRule, 'thresholdLabel' | 'keywordsCsv' | 'defaultSeverity'>) =>
    requestJson<DetectionRule>(`/events/rules/${encodeURIComponent(ruleCode)}`, { method: 'PUT', body: JSON.stringify(payload) });
export const apiCreateDetectionRule = (payload: Omit<DetectionRule, 'id' | 'updatedAt'>) =>
    requestJson<DetectionRule>('/events/rules', { method: 'POST', body: JSON.stringify(payload) });

export const apiGetIncidents = async (fallback: Incident[]): Promise<ApiResult<Incident[]>> => {
    const result = await requestWithFallback<any[]>('/incidents', fallback);
    if (Array.isArray(result.data)) {
        const normalized = result.data.map((item) => normalizeIncident(item, fallback));
        return { data: normalized, source: result.source, errorMessage: result.errorMessage };
    }
    if (DEMO_FALLBACK_ENABLED) {
        return { data: fallback, source: 'demo', errorMessage: result.errorMessage ?? 'The API returned an invalid incidents response.' };
    }
    throw new ApiError(502, 'The incidents API returned an invalid response; expected an array.');
};

export const apiGetIncidentDetail = (incidentId: string) =>
    requestJson<IncidentDetailApiResponse>(`/incidents/${encodeURIComponent(incidentId)}`);

export const apiCreateIncident = async (payload: {
    title: string;
    shipmentId: string;
    route: string;
    severity: string;
}) => {
    const created = await requestJson<any>('/incidents', { method: 'POST', body: JSON.stringify(payload) });
    return normalizeIncident(created);
};

export const apiUpdateIncidentStatus = (incidentId: string, status: string) =>
    requestJson<any>(`/incidents/${encodeURIComponent(incidentId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
    });

export const apiAddIncidentNote = (incidentId: string, note: string) =>
    requestJson<{
        id: number;
        eventTimeFormatted: string;
        title: string;
        description: string;
        severityBadge: string;
    }>(`/incidents/${encodeURIComponent(incidentId)}/notes`, {
        method: 'POST',
        body: JSON.stringify({ note }),
    });

export const apiGetControlTowerSummary = (fallback: ControlTowerDashboardResponse | null = null) =>
    requestWithFallback<ControlTowerDashboardResponse | null>('/controltower/dashboard', fallback);

export const apiGetImpactAnalysis = (incidentId: string) =>
    requestJson<any>(`/impact/${encodeURIComponent(incidentId)}`);
export const apiGetSlaRisk = (incidentId: string) =>
    requestJson<any>(`/slarisk/${encodeURIComponent(incidentId)}`);
export const apiGetSimulation = (incidentId: string) =>
    requestJson<any>(`/simulation/${encodeURIComponent(incidentId)}`);
export const apiEvaluatePolicy = (incidentId: string, strategyId: string) =>
    requestJson<any>(`/policy/evaluate/${encodeURIComponent(incidentId)}/${encodeURIComponent(strategyId)}`);
export const apiGetPolicyMatrix = () =>
    requestJson<any[]>('/policy/matrix');
export const apiGetExecutionStatus = async (incidentId: string): Promise<any | null> => {
    try {
        return await requestJson<any>(`/execution/${encodeURIComponent(incidentId)}`);
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
    }
};
export const apiDispatchExecution = (payload: {
    incidentId: string;
    strategyId: string;
    assignedPartner?: string;
    vehicleId?: string;
    actionNotes?: string;
}) => requestJson<any>('/execution/dispatch', { method: 'POST', body: JSON.stringify(payload) });
export interface LiveMapRecoveryUnit {
    executionId: string;
    strategyName: string;
    assignedPartner: string;
    vehicleId: string;
    currentLocation: string;
    status: string;
    etaFormatted: string;
    coords: [number, number];
}

export interface LiveMapDelivery {
    incidentId: string;
    shipmentId: string;
    title: string;
    routeLabel: string;
    originName: string;
    destinationName: string;
    severity: string;
    status: string;
    isCritical: boolean;
    remainingSlaBufferMinutes: number;
    slaBufferFormatted: string;
    revenueAtRiskFormatted: string;
    vehicleId: string;
    carrier: string;
    temperatureStatus: string;
    progressPercent: number;
    originCoords: [number, number];
    destinationCoords: [number, number];
    currentCoords: [number, number];
    routeCoordinates: [number, number][];
    activeRecovery: LiveMapRecoveryUnit | null;
}

export interface LiveDeliveryMapResponse {
    totalTracked: number;
    criticalCount: number;
    inRecoveryCount: number;
    syncedAt: string;
    deliveries: LiveMapDelivery[];
}

export const apiGetLiveDeliveryMap = () =>
    requestJson<LiveDeliveryMapResponse>('/controltower/live-map');

export const apiGetTrustScore = async (incidentId: string): Promise<any | null> => {
    try {
        return await requestJson<any>(`/trustscore/${encodeURIComponent(incidentId)}`);
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
    }
};
export const apiGetTrustScoreSummary = () =>
    requestJson<any>('/trustscore/summary');

export function connectControlTowerHub(): () => void {
    let connection: HubConnection | undefined;
    let disposed = false;
    if (!localStorage.getItem(TOKEN_STORAGE_KEY)) return () => undefined;

    const notifyRefresh = (eventName: string, payload: unknown) => {
        if (!disposed) {
            window.dispatchEvent(new CustomEvent(SIGNALR_REFRESH_EVENT, { detail: { eventName, payload } }));
        }
    };

    try {
        connection = new HubConnectionBuilder()
            .withUrl(hubUrl('/hubs/controltower'), { accessTokenFactory: () => localStorage.getItem(TOKEN_STORAGE_KEY) ?? '' })
            .withAutomaticReconnect()
            .configureLogging(LogLevel.None)
            .build();

        const markConnected = () => { if (!disposed) notifyApiStatus('connected'); };
        connection.onreconnected(markConnected);
        connection.on('NewDisruptionDetected', (payload) => notifyRefresh('NewDisruptionDetected', payload));
        connection.on('EventCreated', (payload) => notifyRefresh('EventCreated', payload));
        connection.on('IncidentCreated', (payload) => notifyRefresh('IncidentCreated', payload));
        connection.on('IncidentStatusChanged', (payload) => notifyRefresh('IncidentStatusChanged', payload));
        connection.on('IncidentNoteAdded', (payload) => notifyRefresh('IncidentNoteAdded', payload));
        connection.on('ExecutionDispatched', (payload) => notifyRefresh('ExecutionDispatched', payload));
        connection.on('DetectionRulesUpdated', (payload) => notifyRefresh('DetectionRulesUpdated', payload));

        void connection.start().then(markConnected).catch(() => undefined);
    } catch {
        // Realtime is optional; authenticated REST endpoints remain available without the hub.
    }

    return () => {
        disposed = true;
        if (connection) void connection.stop().catch(() => undefined);
    };
}
