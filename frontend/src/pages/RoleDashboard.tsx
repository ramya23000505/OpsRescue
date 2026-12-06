import { useEffect, useState } from 'react';
import { Activity, ArrowRight, RefreshCw, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiGetRoleDashboard, ApiError } from '../services/api';
import type { UserRole } from '../types/auth';

const workspaceLinks = [
  { to: '/control-tower', label: 'Control Tower', detail: 'Operational overview and active incident queue' },
  { to: '/events', label: 'Event & Exception Detection', detail: 'Review and triage detected exceptions' },
  { to: '/incidents', label: 'Incident Management', detail: 'Investigate cases and update recovery status' },
];

function prettyLabel(value: string): string {
  return value.replace(/([A-Z])/g, ' $1').replace(/^./, (letter) => letter.toUpperCase());
}

type DashboardValue = string | number | boolean | null;
type DashboardRecord = Record<string, unknown>;

function isRecord(value: unknown): value is DashboardRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function scalarEntries(data: DashboardRecord): [string, DashboardValue][] {
  return Object.entries(data).filter((entry): entry is [string, DashboardValue] =>
    entry[0] !== 'userId' && (entry[1] === null || ['string', 'number', 'boolean'].includes(typeof entry[1])),
  );
}

export function RoleDashboard({ role }: { role: UserRole }) {
  const { user, refreshUser } = useAuth();
  const [dashboardData, setDashboardData] = useState<unknown>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([apiGetRoleDashboard(role), refreshUser()])
      .then(([data]) => {
        if (active) setDashboardData(data);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(reason instanceof ApiError ? reason.message : 'Unable to load this role dashboard.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [role, refreshUser, reload]);

  const roleProfile = user?.roleProfile;
  const profileFields = roleProfile ? Object.entries(roleProfile) : [];
  const dashboardRecord = isRecord(dashboardData) ? dashboardData : undefined;
  const dashboardMetrics = dashboardRecord ? scalarEntries(dashboardRecord) : [];
  const recentUsers = Array.isArray(dashboardRecord?.recentUsers) ? dashboardRecord.recentUsers.filter(isRecord) : [];
  const teamMembers = Array.isArray(dashboardRecord?.branchTeamMembers) ? dashboardRecord.branchTeamMembers.filter(isRecord) : [];
  const branchManagers = Array.isArray(dashboardRecord?.branchManagers) ? dashboardRecord.branchManagers.filter((item): item is string => typeof item === 'string') : [];

  return (
    <div className="page-stack role-dashboard-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ROLE DASHBOARD · {role.toUpperCase()}</div>
          <h1>{role} Dashboard</h1>
          <p>Account and role dashboard data loaded from the OpsRescue API.</p>
        </div>
        <div className="page-actions">
          <button className="button button-secondary" type="button" onClick={() => setReload((count) => count + 1)} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {error && <div className="role-dashboard-error" role="alert"><strong>{error.includes('Access Denied') ? 'Access Denied' : 'Dashboard unavailable'}</strong><span>{error}</span></div>}

      <section className="role-dashboard-overview">
        <div className="role-profile-card panel">
          <div className="role-dashboard-card-heading"><span className="role-dashboard-icon"><ShieldCheck size={18} /></span><div><div className="eyebrow">AUTHENTICATED ACCOUNT</div><h2>{user?.fullName ?? 'Signed-in user'}</h2></div></div>
          <div className="role-dashboard-user-meta"><span>@{user?.username ?? '—'}</span><span>{user?.email ?? '—'}</span></div>
          <div className="profile-field-list">
            {profileFields.length > 0 ? profileFields.map(([key, value]) => (
              <div className="profile-field-row" key={key}><span>{prettyLabel(key)}</span><strong>{String(value || '—')}</strong></div>
            )) : <p className="role-profile-empty">No additional role profile fields are assigned to this account.</p>}
          </div>
        </div>

        <div className="role-api-card panel">
          <div className="role-dashboard-card-heading"><span className="role-dashboard-icon role-dashboard-icon-blue"><Activity size={18} /></span><div><div className="eyebrow">API DASHBOARD RESPONSE</div><h2>{role} Dashboard</h2></div></div>
          {loading ? <div className="role-dashboard-loading" role="status">Loading role dashboard…</div> : !dashboardRecord ? <div className="role-dashboard-loading">The API returned an unsupported dashboard response.</div> : (
            <>
              <div className="role-dashboard-metrics">
                {dashboardMetrics.map(([key, value]) => <div className="role-dashboard-metric" key={key}><span>{prettyLabel(key)}</span><strong>{value === null ? '—' : String(value)}</strong></div>)}
              </div>
              {recentUsers.length > 0 && <div className="role-dashboard-list"><h3>Recent users</h3>{recentUsers.map((item, index) => <div className="role-dashboard-list-row" key={String(item.id ?? index)}><span><strong>{String(item.fullName ?? '—')}</strong><small>{String(item.email ?? item.username ?? '')}</small></span><span>{String(item.role ?? '')}</span></div>)}</div>}
              {teamMembers.length > 0 && <div className="role-dashboard-list"><h3>Branch team</h3>{teamMembers.map((item, index) => <div className="role-dashboard-list-row" key={String(item.userId ?? index)}><span><strong>{String(item.fullName ?? '—')}</strong><small>{String(item.employeeId ?? '')}</small></span><span>{String(item.designation ?? '')}</span></div>)}</div>}
              {branchManagers.length > 0 && <div className="role-dashboard-list"><h3>Branch managers</h3>{branchManagers.map((name, index) => <div className="role-dashboard-list-row" key={`${name}-${index}`}><strong>{name}</strong></div>)}</div>}
            </>
          )}
          <div className="role-dashboard-endpoint">GET /api/Dashboard/{role === 'Admin' ? 'admin' : role === 'Operations Manager' ? 'operations-manager' : role === 'Operations User' ? 'operations-user' : 'delivery-partner'}</div>
        </div>
      </section>

      <section className="role-workspace-section">
        <div className="role-workspace-heading"><div className="eyebrow">OPSRESCUE WORKSPACE</div><h2>Continue to your operations tools</h2></div>
        <div className="role-workspace-links">
          {workspaceLinks.map((item) => (
            <Link to={item.to} className="role-workspace-link panel" key={item.to}>
              <span><strong>{item.label}</strong><small>{item.detail}</small></span><ArrowRight size={16} />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
