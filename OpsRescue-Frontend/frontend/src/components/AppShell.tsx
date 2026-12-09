import { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, AlertTriangle, Bell, ClipboardList, Gauge,
  LayoutDashboard, LogOut, MapPin, PackageCheck, Radio, Search, ShieldCheck, Siren, Workflow,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { DEMO_FALLBACK_ENABLED } from '../services/api';

const primaryLinks = [
  { to: '/control-tower', label: 'Control Tower', icon: Gauge },
  { to: '/live-map', label: 'Live Delivery Map', icon: MapPin },
  { to: '/events', label: 'Event & Exception Detection', icon: Radio },
  { to: '/incidents', label: 'Incident Management', icon: Siren },
];
const integrations = [
  { slug: 'impact-analysis', label: 'Impact Analysis', icon: Activity },
  { slug: 'sla-risk-analysis', label: 'SLA Risk Analysis', icon: AlertTriangle },
  { slug: 'recovery-simulator', label: 'Recovery Simulator', icon: Workflow },
  { slug: 'policy-approvals', label: 'Policy & Approvals', icon: ClipboardList },
  { slug: 'recovery-execution', label: 'Recovery Execution', icon: PackageCheck },
  { slug: 'accountability-trust-score', label: 'Accountability & Trust Score', icon: ShieldCheck },
];
const moduleTitles: Record<string, string> = {
  '/control-tower': 'Control Tower', '/live-map': 'Live Delivery Map', '/events': 'Event & Exception Detection', '/incidents': 'Incident Management',
};
const apiStatusLabels = {
  idle: 'API NOT CHECKED',
  checking: 'CHECKING API',
  connected: 'API CONNECTED',
  offline: 'API OFFLINE',
};

export function AppShell() {
  const { globalSearch, setGlobalSearch, apiError, clearApiError } = useApp();
  const { user, apiStatus, accessDenied, clearAccessDenied, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const canAccessOps = user?.role !== 'Delivery Partner';
  const moduleTitle = useMemo(() => {
    if (moduleTitles[location.pathname]) return moduleTitles[location.pathname];
    if (location.pathname.startsWith('/integrations/')) {
      const slug = location.pathname.split('/').pop() ?? '';
      return integrations.find((item) => item.slug === slug)?.label ?? 'Integration Summary';
    }
    if (location.pathname.startsWith('/dashboard/')) return 'Role Dashboard';
    return 'Operations Intelligence';
  }, [location.pathname]);
  const displayName = user?.fullName || user?.username || 'OpsRescue user';
  const initials = displayName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand-lockup" aria-label="OpsRescue role dashboard">
          <span className="brand-mark"><Activity size={18} strokeWidth={2.2} /></span>
          <span className="brand-copy"><strong>OPSRESCUE</strong><small>OPERATIONS INTELLIGENCE</small></span>
        </NavLink>
        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Primary navigation">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive || location.pathname.startsWith('/dashboard/') ? 'nav-link-active' : ''}`}>
            <LayoutDashboard size={17} strokeWidth={1.8} /><span>Role Dashboard</span>
          </NavLink>
          {canAccessOps && primaryLinks.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        {canAccessOps && (
          <>
            <div className="sidebar-section-label integration-label">CONNECTED MODULES <span>6</span></div>
            <nav className="integration-nav" aria-label="Connected teammate modules">
              {integrations.map(({ slug, label, icon: Icon }) => (
                <NavLink key={slug} to={`/integrations/${slug}`} className={({ isActive }) => `nav-link nav-link-subtle ${isActive ? 'nav-link-active' : ''}`}>
                  <Icon size={16} strokeWidth={1.7} /><span>{label}</span><span className="nav-contract-dot" title={apiStatus === 'connected' ? 'Live API Connected' : 'Live API status unavailable'} />
                </NavLink>
              ))}
            </nav>
          </>
        )}
        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="user-avatar user-avatar-muted">{initials}</div>
            <div className="sidebar-user-copy">
              <strong>{displayName}</strong>
              <span>@{user?.username ?? '—'}</span>
              <span className="locked-role-badge" title="Role is assigned to this account">{user?.role ?? 'Role unavailable'}</span>
            </div>
            <button className="icon-button sidebar-logout" aria-label="Sign out" title="Sign out" onClick={() => { logout(); navigate('/login', { replace: true }); }}><LogOut size={15} /></button>
          </div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumbs"><LayoutDashboard size={15} /><span>Home</span><span className="breadcrumb-separator">/</span><strong>{moduleTitle}</strong></div>
          <label className="global-search"><Search size={15} /><input value={globalSearch} onChange={(event) => setGlobalSearch(event.target.value)} placeholder="Search incidents, shipments…" aria-label="Search incidents and shipments" /><kbd>⌘ K</kbd></label>
          <div className="topbar-actions">
            <div className={`connection-status connection-status-${apiStatus}`} role="status"><span className={`connection-dot connection-dot-${apiStatus}`} /><span>{apiStatusLabels[apiStatus]}</span></div>
            <div className="notification-wrap">
              <button className={`icon-button notification-button ${notificationsOpen ? 'is-active' : ''}`} aria-label="Notifications" onClick={() => setNotificationsOpen((open) => !open)}><Bell size={17} /><span className="notification-count">{DEMO_FALLBACK_ENABLED ? 3 : 0}</span></button>
              {notificationsOpen && <div className="notification-popover"><strong>Notifications</strong>{DEMO_FALLBACK_ENABLED ? <><div><span className="notification-marker marker-red" />P1 cold-chain incident needs review <small>2 min ago</small></div><div><span className="notification-marker marker-yellow" />4 approvals awaiting sign-off <small>8 min ago</small></div><div><span className="notification-marker marker-blue" />Recovery ETA updated for SHP-1042 <small>12 min ago</small></div></> : <p>No live notification feed is configured.</p>}</div>}
            </div>
            <button className="topbar-avatar" title={displayName} aria-label={`Signed in as ${displayName}`}>{initials}</button>
          </div>
        </header>
        <main className="main-content">
          {apiStatus === 'offline' && (
            <div className="access-denied-banner" role="alert">
              <strong>Backend API Offline</strong>
              <span>Unable to reach the configured OpsRescue API. Check the API base URL and backend or reverse-proxy availability; live mode does not replace failed requests with sample data.</span>
            </div>
          )}
          {apiError && apiStatus !== 'offline' && (
            <div className="access-denied-banner" role="alert">
              <strong>API Error</strong>
              <span>{apiError}</span>
              <button type="button" onClick={clearApiError}>Dismiss</button>
            </div>
          )}
          {accessDenied && <div className="access-denied-banner" role="alert"><strong>Access Denied</strong><span>{accessDenied}</span><button type="button" onClick={clearAccessDenied}>Dismiss</button></div>}
          <Outlet />
        </main>
        <footer className="app-footer">OpsRescue — Real-Time Enterprise Operations Intelligence <span>|</span> Team Thread Titans.</footer>
      </div>
    </div>
  );
}
