import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { GuestRoute, ProtectedRoute, RoleHomeRedirect } from './components/ProtectedRoute';
import type { UserRole } from './types/auth';

const ControlTower = lazy(() => import('./pages/ControlTower').then((module) => ({ default: module.ControlTower })));
const Events = lazy(() => import('./pages/Events').then((module) => ({ default: module.Events })));
const Incidents = lazy(() => import('./pages/Incidents').then((module) => ({ default: module.Incidents })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((module) => ({ default: module.AuthPage })));
const IntegrationPage = lazy(() => import('./pages/IntegrationPage').then((module) => ({ default: module.IntegrationPage })));
const LiveDeliveryMap = lazy(() => import('./pages/LiveDeliveryMap').then((module) => ({ default: module.LiveDeliveryMap })));
const RoleDashboard = lazy(() => import('./pages/RoleDashboard').then((module) => ({ default: module.RoleDashboard })));

const OPERATIONS_ROLES: UserRole[] = ['Admin', 'Operations Manager', 'Operations User'];

export function App() {
  return (
    <Suspense fallback={<div className="session-loading" role="status">Loading OpsRescue workspace…</div>}>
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
          <Route path="/live-map" element={<ProtectedRoute allowedRoles={OPERATIONS_ROLES}><LiveDeliveryMap /></ProtectedRoute>} />
          <Route path="/events" element={<ProtectedRoute allowedRoles={OPERATIONS_ROLES}><Events /></ProtectedRoute>} />
          <Route path="/incidents" element={<ProtectedRoute allowedRoles={OPERATIONS_ROLES}><Incidents /></ProtectedRoute>} />
          <Route path="/integrations/:slug" element={<ProtectedRoute allowedRoles={OPERATIONS_ROLES}><IntegrationPage /></ProtectedRoute>} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
