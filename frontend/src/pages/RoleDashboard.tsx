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
  const dashboardJson = dashboardData === undefined ? '' : JSON.stringify(dashboardData, null, 2);

  return (
    <div className="page-stack role-dashboard-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ROLE DASHBOARD · {role.toUpperCase()}</div>
          <h1>{role} Dashboard</h1>
          <p>Live dashboard data and account profile from the OpsRescue API.</p>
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
          <div className="role-dashboard-card-heading"><span className="role-dashboard-icon role-dashboard-icon-blue"><Activity size={18} /></span><div><div className="eyebrow">LIVE ROLE DATA</div><h2>{role} Dashboard</h2></div></div>
          {loading ? <div className="role-dashboard-loading" role="status">Loading role dashboard…</div> : dashboardData === undefined ? <div className="role-dashboard-loading">No dashboard response received.</div> : (
            <pre className="role-dashboard-json">{dashboardJson}</pre>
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
