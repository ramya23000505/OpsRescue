import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr';
import type { EventRecord, Incident } from '../types';
import {
  DEFAULT_ROLE_FIELDS,
  ROLE_DASHBOARD_ENDPOINTS,
  type AuthResponse,
  type LoginPayload,
  type RegisterPayload,
  type RoleFieldsResponse,
  type UserRole,
} from '../types/auth';

export const TOKEN_STORAGE_KEY = 'opsrescue_token';
export const API_STATUS_EVENT = 'opsrescue:api-status';
export const SESSION_EXPIRED_EVENT = 'opsrescue:session-expired';
export const ACCESS_DENIED_EVENT = 'opsrescue:access-denied';
export const HUB_STATUS_EVENT = 'opsrescue:hub-status';
export const HUB_DATA_EVENT = 'opsrescue:hub-data';
export type ApiConnectionStatus = 'idle' | 'checking' | 'connected' | 'offline';
export type HubConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnected';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export interface ApiResult<T> {
  data: T;
  source: 'api' | 'demo';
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

function notifyHubStatus(status: HubConnectionStatus): void {
  window.dispatchEvent(new CustomEvent<HubConnectionStatus>(HUB_STATUS_EVENT, { detail: status }));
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
    throw new ApiError(0, 'Unable to reach the OpsRescue API. Check that the backend is running and its HTTPS certificate is trusted.');
  }

  notifyApiStatus('connected');
  const responseText = await response.text();
  let body: unknown;
  if (responseText) {
    try {
      body = JSON.parse(responseText) as unknown;
    } catch {
      body = responseText;
    }
  }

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
    if (error instanceof ApiError && (error.status === 0 || error.status === 404)) return { data: fallback, source: 'demo' };
    throw error;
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
        const fields = Array.isArray(responseFields) ? responseFields.filter((field): field is (typeof fallbackFields)[number] =>
          typeof field === 'string' && (fallbackFields as string[]).includes(field),
        ) : fallbackFields;
        return [role, fields];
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

export const apiGetEvents = (fallback: EventRecord[]) => requestWithFallback('/events', fallback);
export const apiGetIncidents = (fallback: Incident[]) => requestWithFallback('/incidents', fallback);
export const apiGetControlTowerSummary = (fallback: unknown = {}) => requestWithFallback('/controltower/summary', fallback);

export function connectControlTowerHub(role: UserRole): () => void {
  let connection: HubConnection | undefined;
  let disposed = false;
  if (role === 'Delivery Partner' || !localStorage.getItem(TOKEN_STORAGE_KEY)) {
    notifyHubStatus('idle');
    return () => undefined;
  }
  notifyHubStatus('connecting');
  try {
    connection = new HubConnectionBuilder()
      .withUrl('/hubs/incidents', { accessTokenFactory: () => localStorage.getItem(TOKEN_STORAGE_KEY) ?? '' })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.None)
      .build();
    const markConnected = () => { if (!disposed) notifyHubStatus('connected'); };
    const refreshWorkspace = () => {
      if (!disposed) window.dispatchEvent(new Event(HUB_DATA_EVENT));
    };
    ['EventCreated', 'IncidentCreated', 'IncidentStatusChanged'].forEach((eventName) => connection?.on(eventName, refreshWorkspace));
    connection.onreconnecting(() => { if (!disposed) notifyHubStatus('connecting'); });
    connection.onreconnected(markConnected);
    connection.onclose(() => { if (!disposed) notifyHubStatus('disconnected'); });
    void connection.start().then(markConnected).catch(() => { if (!disposed) notifyHubStatus('disconnected'); });
  } catch {
    notifyHubStatus('disconnected');
  }
  return () => {
    disposed = true;
    if (connection) void connection.stop().catch(() => undefined);
    notifyHubStatus('idle');
  };
}
