import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLE_DASHBOARD_PATHS, type UserRole } from '../types/auth';

function SessionLoading() {
  return <main className="session-loading" role="status">Restoring your OpsRescue session…</main>;
}

export function ProtectedRoute({ requiredRole, children }: { requiredRole?: UserRole; children?: ReactNode }) {
  const { user, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) return <SessionLoading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to={ROLE_DASHBOARD_PATHS[user.role]} replace />;
  }
  return children ? <>{children}</> : <Outlet />;
}

export function GuestRoute({ children }: { children: ReactNode }) {
  const { user, isInitializing } = useAuth();
  if (isInitializing) return <SessionLoading />;
  if (user) return <Navigate to={ROLE_DASHBOARD_PATHS[user.role]} replace />;
  return <>{children}</>;
}

export function RoleHomeRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_DASHBOARD_PATHS[user.role]} replace />;
}
