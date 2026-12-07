import { useEffect, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ACCESS_DENIED_EVENT } from '../services/api';
import { ROLE_DASHBOARD_PATHS, type UserRole } from '../types/auth';

function SessionLoading() {
  return <main className="session-loading" role="status">Restoring your OpsRescue session…</main>;
}

export function ProtectedRoute({
  requiredRole,
  allowedRoles,
  children,
}: {
  requiredRole?: UserRole;
  allowedRoles?: UserRole[];
  children?: ReactNode;
}) {
  const { user, isInitializing } = useAuth();
  const location = useLocation();

  const isForbidden = Boolean(
    user && (
      (requiredRole && user.role !== requiredRole)
      || (allowedRoles && !allowedRoles.includes(user.role))
    ),
  );

  useEffect(() => {
    if (isForbidden && user) {
      window.dispatchEvent(new CustomEvent<string>(ACCESS_DENIED_EVENT, {
        detail: `Role '${user.role}' does not have access to ${location.pathname}. Redirected to your workspace.`,
      }));
    }
  }, [isForbidden, user, location.pathname]);

  if (isInitializing) return <SessionLoading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (isForbidden) {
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
