import { useEffect, useState } from 'react';
import { Activity, ArrowRight, Building2, RefreshCw, ShieldCheck, Truck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { KpiCard, StatusBadge } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { apiDecideRegistrationRequest, apiGetRegistrationRequests, apiGetRoleDashboard, ApiError } from '../services/api';
import type { RegistrationRequest, UserRole } from '../types/auth';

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
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [registrationRequests, setRegistrationRequests] = useState<RegistrationRequest[]>([]);
  const [requestBusy, setRequestBusy] = useState<number | null>(null);
  const [requestFeedback, setRequestFeedback] = useState('');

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

  useEffect(() => {
    if (role !== 'Admin') return undefined;
    let active = true;
    void apiGetRegistrationRequests('Pending')
      .then((requests) => { if (active) setRegistrationRequests(requests); })
      .catch((reason: unknown) => { if (active) setRequestFeedback(reason instanceof Error ? reason.message : 'Unable to load registration requests.'); });
    return () => { active = false; };
  }, [role, reload]);

  const decideRequest = async (request: RegistrationRequest, decision: 'Approved' | 'Rejected') => {
    setRequestBusy(request.userId);
    setRequestFeedback('');
    try {
      await apiDecideRegistrationRequest(request.userId, decision);
      setRegistrationRequests((current) => current.filter((item) => item.userId !== request.userId));
      setRequestFeedback(`${request.fullName} was ${decision.toLowerCase()}.`);
    } catch (reason) {
      setRequestFeedback(reason instanceof Error ? reason.message : 'Unable to update this registration request.');
    } finally {
      setRequestBusy(null);
    }
  };

  const roleProfile = user?.roleProfile;
  const profileFields = roleProfile ? Object.entries(roleProfile) : [];
  const canAccessOps = role !== 'Delivery Partner';

  return (
    <div className="page-stack role-dashboard-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ROLE DASHBOARD · {role.toUpperCase()}</div>
          <h1>{role} Dashboard</h1>
          <p>Live operational metrics and verified account profile from the OpsRescue API.</p>
        </div>
        <div className="page-actions">
          <button className="button button-secondary" type="button" onClick={() => setReload((count) => count + 1)} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {error && <div className="role-dashboard-error" role="alert"><strong>{error.includes('Access Denied') ? 'Access Denied' : 'Dashboard unavailable'}</strong><span>{error}</span></div>}

      {!loading && dashboardData && role === 'Admin' && (
        <section className="kpi-grid" aria-label="Admin role metrics">
          <KpiCard label="TOTAL PLATFORM USERS" value={String(dashboardData.totalUsersCount ?? 0).padStart(2, '0')} detail="Registered OpsRescue accounts" icon={Users} tone="blue" />
          <KpiCard label="ADMINS" value={String(dashboardData.adminCount ?? 0).padStart(2, '0')} detail="Platform administrators" icon={ShieldCheck} tone="red" />
          <KpiCard label="OPERATIONS STAFF" value={String((dashboardData.operationsManagerCount ?? 0) + (dashboardData.operationsUserCount ?? 0)).padStart(2, '0')} detail={`${dashboardData.operationsManagerCount ?? 0} Managers · ${dashboardData.operationsUserCount ?? 0} Triage Users`} icon={Building2} tone="yellow" />
          <KpiCard label="DELIVERY PARTNERS" value={String(dashboardData.deliveryPartnerCount ?? 0).padStart(2, '0')} detail="Active fleet operators" icon={Truck} tone="green" />
        </section>
      )}

      {role === 'Admin' && (
        <section className="panel queue-panel" aria-labelledby="registration-queue-title">
          <div className="panel-heading queue-heading">
            <div><div className="eyebrow">ADMIN REVIEW</div><h2 id="registration-queue-title">Registration approval queue</h2><p>Review self-service accounts before they receive access.</p></div>
            <span className="status-badge status-warning">{registrationRequests.length} pending</span>
          </div>
          {requestFeedback && <div className="queue-feedback" role="status">{requestFeedback}</div>}
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>APPLICANT</th><th>ROLE</th><th>PROFILE DETAILS</th><th>SUBMITTED</th><th>ACTIONS</th></tr></thead>
              <tbody>
                {registrationRequests.length === 0 ? <tr><td colSpan={5} className="empty-state">No pending registration requests.</td></tr> : registrationRequests.map((request) => {
                  const details = [request.employeeId, request.department, request.branchLocation, request.partnerId, request.companyName, request.vehicleNumber, request.operatingLocation].filter(Boolean).join(' · ');
                  return <tr key={request.userId}>
                    <td><div className="table-main">{request.fullName}<span className="table-subline">{request.email} · @{request.username}</span></div></td>
                    <td><StatusBadge status={request.role} /></td>
                    <td className="table-muted">{details || 'No profile metadata'}</td>
                    <td className="table-muted">{new Date(request.createdAt).toLocaleString()}</td>
                    <td><div className="queue-actions"><button className="button button-small button-primary" type="button" disabled={requestBusy !== null} onClick={() => void decideRequest(request, 'Approved')}>Approve</button><button className="button button-small button-secondary" type="button" disabled={requestBusy !== null} onClick={() => void decideRequest(request, 'Rejected')}>Reject</button></div></td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {!loading && dashboardData && role === 'Operations Manager' && (
        <section className="kpi-grid" aria-label="Operations Manager metrics">
          <KpiCard label="BRANCH LOCATION" value={dashboardData.branchLocation ?? '—'} detail={dashboardData.department ?? 'Logistics'} icon={Building2} tone="blue" />
          <KpiCard label="BRANCH TEAM SIZE" value={String(dashboardData.totalOperationsUsersInBranch ?? 0).padStart(2, '0')} detail="Operations users in branch" icon={Users} tone="green" />
          <KpiCard label="FLEET PARTNERS" value={String(dashboardData.totalDeliveryPartnersInLocation ?? 0).padStart(2, '0')} detail="Operating in location" icon={Truck} tone="yellow" />
          <KpiCard label="DESIGNATION" value={dashboardData.designation ?? 'Manager'} detail={`ID: ${dashboardData.employeeId ?? '—'}`} icon={ShieldCheck} tone="red" />
        </section>
      )}

      {!loading && dashboardData && role === 'Operations User' && (
        <section className="kpi-grid" aria-label="Operations User metrics">
          <KpiCard label="BRANCH LOCATION" value={dashboardData.branchLocation ?? '—'} detail={dashboardData.department ?? 'Triage'} icon={Building2} tone="blue" />
          <KpiCard label="BRANCH COLLEAGUES" value={String(dashboardData.branchColleaguesCount ?? 0).padStart(2, '0')} detail="Peers in same hub" icon={Users} tone="green" />
          <KpiCard label="BRANCH MANAGERS" value={String(dashboardData.branchManagers?.length ?? 0).padStart(2, '0')} detail={(dashboardData.branchManagers ?? []).join(', ') || 'None assigned'} icon={ShieldCheck} tone="yellow" />
          <KpiCard label="DESIGNATION" value={dashboardData.designation ?? 'Operator'} detail={`ID: ${dashboardData.employeeId ?? '—'}`} icon={Activity} tone="red" />
        </section>
      )}

      {!loading && dashboardData && role === 'Delivery Partner' && (
        <section className="kpi-grid" aria-label="Delivery Partner metrics">
          <KpiCard label="PARTNER ID" value={dashboardData.partnerId ?? '—'} detail={dashboardData.companyName ?? 'Carrier'} icon={ShieldCheck} tone="blue" />
          <KpiCard label="ASSIGNED VEHICLE" value={dashboardData.vehicleNumber ?? '—'} detail="Verified fleet unit" icon={Truck} tone="green" />
          <KpiCard label="OPERATING CORRIDOR" value={dashboardData.operatingLocation ?? '—'} detail={`${dashboardData.peersInOperatingLocation ?? 0} corridor peers`} icon={Building2} tone="yellow" />
          <KpiCard label="PARTNER STATUS" value={dashboardData.status ?? 'Active'} detail={dashboardData.phoneNumber ?? '—'} icon={Activity} tone="red" />
        </section>
      )}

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
          <div className="role-dashboard-card-heading"><span className="role-dashboard-icon role-dashboard-icon-blue"><Activity size={18} /></span><div><div className="eyebrow">LIVE ROLE DATA</div><h2>{role === 'Admin' ? 'Recent Registered Users' : role === 'Operations Manager' ? 'Branch Operations Team' : `${role} Summary`}</h2></div></div>
          {loading ? (
            <div className="role-dashboard-loading" role="status">Loading role dashboard…</div>
          ) : !dashboardData ? (
            <div className="role-dashboard-loading">No dashboard response received.</div>
          ) : role === 'Admin' && Array.isArray(dashboardData.recentUsers) ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>USER</th><th>EMAIL</th><th>ROLE</th></tr></thead>
                <tbody>
                  {dashboardData.recentUsers.map((u: any) => (
                    <tr key={u.id}>
                      <td><div className="table-main">{u.fullName}<span className="table-subline">@{u.username}</span></div></td>
                      <td>{u.email}</td>
                      <td><StatusBadge status={u.role} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : role === 'Operations Manager' && Array.isArray(dashboardData.branchTeamMembers) ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>EMPLOYEE</th><th>ID</th><th>DESIGNATION</th></tr></thead>
                <tbody>
                  {dashboardData.branchTeamMembers.length > 0 ? dashboardData.branchTeamMembers.map((m: any) => (
                    <tr key={m.userId}>
                      <td><strong>{m.fullName}</strong></td>
                      <td>{m.employeeId}</td>
                      <td>{m.designation}</td>
                    </tr>
                  )) : <tr><td colSpan={3} className="empty-state">No branch team members assigned yet.</td></tr>}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="profile-field-list">
              {Object.entries(dashboardData)
                .filter(([, val]) => typeof val !== 'object' || Array.isArray(val))
                .map(([key, val]) => (
                  <div className="profile-field-row" key={key}>
                    <span>{prettyLabel(key)}</span>
                    <strong>{Array.isArray(val) ? (val.join(', ') || 'None') : String(val ?? '—')}</strong>
                  </div>
                ))}
            </div>
          )}
        </div>
      </section>

      {canAccessOps ? (
        <section className="role-workspace-section">
          <div className="role-workspace-heading"><div className="eyebrow">OPSRESCUE WORKSPACE</div><h2>Continue to your operations tools</h2></div>
          <div className="role-workspace-links">
            {workspaceLinks.map((item) => (
              <Link className="panel role-workspace-card" to={item.to} key={item.to}>
                <div><strong>{item.label}</strong><p>{item.detail}</p></div>
                <ArrowRight size={16} />
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <section className="panel" style={{ padding: '16px' }}>
          <div className="eyebrow">PARTNER ACCESS SCOPE</div>
          <h3 style={{ marginTop: 4 }}>Delivery Partner Workspace</h3>
          <p style={{ margin: '6px 0 0', color: 'var(--muted)' }}>
            Your account is scoped to Delivery Partner operations. Control Tower administration, policy overrides, and dispatch controls are restricted to Operations staff.
          </p>
        </section>
      )}
    </div>
  );
}
