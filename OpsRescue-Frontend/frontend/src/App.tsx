import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { GuestRoute, ProtectedRoute, RoleHomeRedirect } from './components/ProtectedRoute';
import { ControlTower } from './pages/ControlTower';
import { Events } from './pages/Events';
import { Incidents } from './pages/Incidents';
import { AuthPage } from './pages/AuthPage';
import { IntegrationPage } from './pages/IntegrationPage';
import { RoleDashboard } from './pages/RoleDashboard';
import type { UserRole } from './types/auth';

const OPERATIONS_ROLES: UserRole[] = ['Admin', 'Operations Manager', 'Operations User'];

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<GuestRoute><AuthPage mode="login" /></GuestRoute>} />
      <Route path="/register" element={<GuestRoute><AuthPage mode="register" /></GuestRoute>} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<RoleHomeRedirect />} />
          <Route path="/dashboard/admin" element={<ProtectedRoute requiredRole="Admin"><RoleDashboard role="Admin" /></ProtectedRoute>} />
          <Route path="/dashboard/operations-manager" element={<ProtectedRoute requiredRole="Operations Manager"><RoleDashboard role="Operations Manager" /></ProtectedRoute>} />
          <Route path="/dashboard/operations-user" element={<ProtectedRoute requiredRole="Operations User"><RoleDashboard role="Operations User" /></ProtectedRoute>} />
          <Route path="/dashboard/delivery-partner" element={<ProtectedRoute requiredRole="Delivery Partner"><RoleDashboard role="Delivery Partner" /></ProtectedRoute>} />
          <Route path="/control-tower" element={<ProtectedRoute allowedRoles={OPERATIONS_ROLES}><ControlTower /></ProtectedRoute>} />
          <Route path="/events" element={<ProtectedRoute allowedRoles={OPERATIONS_ROLES}><Events /></ProtectedRoute>} />
          <Route path="/incidents" element={<ProtectedRoute allowedRoles={OPERATIONS_ROLES}><Incidents /></ProtectedRoute>} />
          <Route path="/integrations/:slug" element={<ProtectedRoute allowedRoles={OPERATIONS_ROLES}><IntegrationPage /></ProtectedRoute>} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
