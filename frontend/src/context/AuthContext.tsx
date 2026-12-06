import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ACCESS_DENIED_EVENT,
  API_STATUS_EVENT,
  HUB_STATUS_EVENT,
  SESSION_EXPIRED_EVENT,
  TOKEN_STORAGE_KEY,
  apiGetMe,
  apiLogin,
  apiRegister,
  connectControlTowerHub,
  type ApiConnectionStatus,
  type HubConnectionStatus,
} from '../services/api';
import type { AuthResponse, AuthenticatedUser, LoginPayload, RegisterPayload } from '../types/auth';
import { isUserRole } from '../types/auth';

interface AuthContextValue {
  user: AuthenticatedUser | null;
  isInitializing: boolean;
  apiStatus: ApiConnectionStatus;
  hubStatus: HubConnectionStatus;
  accessDenied: string | null;
  login: (payload: LoginPayload) => Promise<AuthenticatedUser>;
  register: (payload: RegisterPayload) => Promise<AuthenticatedUser>;
  refreshUser: () => Promise<AuthenticatedUser | null>;
  logout: () => void;
  clearAccessDenied: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapUser(response: AuthResponse): AuthenticatedUser {
  if (!isUserRole(response.role)) throw new Error('The API returned an unsupported account role.');
  return {
    userId: response.userId,
    fullName: response.fullName,
    username: response.username,
    email: response.email,
    role: response.role,
    roleProfile: response.roleProfile ?? null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [apiStatus, setApiStatus] = useState<ApiConnectionStatus>('checking');
  const [hubStatus, setHubStatus] = useState<HubConnectionStatus>('idle');
  const [accessDenied, setAccessDenied] = useState<string | null>(null);
  const restoreStarted = useRef(false);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      setUser(null);
      setSessionToken(null);
      return null;
    }
    const response = await apiGetMe();
    if (response.token) localStorage.setItem(TOKEN_STORAGE_KEY, response.token);
    const activeUser = mapUser(response);
    setUser(activeUser);
    setSessionToken(localStorage.getItem(TOKEN_STORAGE_KEY));
    setApiStatus('connected');
    return activeUser;
  }, []);

  const establishSession = useCallback((response: AuthResponse) => {
    if (!response.token?.trim()) throw new Error('The API response did not contain a JWT token.');
    const activeUser = mapUser(response);
    localStorage.setItem(TOKEN_STORAGE_KEY, response.token);
    setSessionToken(response.token);
    setUser(activeUser);
    setApiStatus('connected');
    return activeUser;
  }, []);

  const login = useCallback(async (payload: LoginPayload) => establishSession(await apiLogin(payload)), [establishSession]);
  const register = useCallback(async (payload: RegisterPayload) => establishSession(await apiRegister(payload)), [establishSession]);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setSessionToken(null);
    setUser(null);
  }, []);

  const clearAccessDenied = useCallback(() => setAccessDenied(null), []);

  useEffect(() => {
    const onStatus = (event: Event) => setApiStatus((event as CustomEvent<ApiConnectionStatus>).detail);
    const onHubStatus = (event: Event) => setHubStatus((event as CustomEvent<HubConnectionStatus>).detail);
    const onSessionExpired = () => {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setSessionToken(null);
      setUser(null);
    };
    const onAccessDenied = (event: Event) => setAccessDenied((event as CustomEvent<string>).detail);
    window.addEventListener(API_STATUS_EVENT, onStatus);
    window.addEventListener(HUB_STATUS_EVENT, onHubStatus);
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    window.addEventListener(ACCESS_DENIED_EVENT, onAccessDenied);
    return () => {
      window.removeEventListener(API_STATUS_EVENT, onStatus);
      window.removeEventListener(HUB_STATUS_EVENT, onHubStatus);
      window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
      window.removeEventListener(ACCESS_DENIED_EVENT, onAccessDenied);
    };
  }, []);

  useEffect(() => {
    if (restoreStarted.current) return;
    restoreStarted.current = true;
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      setApiStatus('idle');
      setIsInitializing(false);
      return;
    }
    void refreshUser()
      .catch(() => setUser(null))
      .finally(() => setIsInitializing(false));
  }, [refreshUser]);

  useEffect(() => {
    if (!sessionToken || !user) {
      setHubStatus('idle');
      return undefined;
    }
    return connectControlTowerHub(user.role);
  }, [sessionToken, user?.role]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    isInitializing,
    apiStatus,
    hubStatus,
    accessDenied,
    login,
    register,
    refreshUser,
    logout,
    clearAccessDenied,
  }), [user, isInitializing, apiStatus, hubStatus, accessDenied, login, register, refreshUser, logout, clearAccessDenied]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
