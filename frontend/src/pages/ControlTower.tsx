import { useMemo, useState } from 'react';
import { Activity, ArrowDownToLine, ArrowRight, Clock3, Filter, MapPin, RefreshCw, ShieldAlert, Timer, Truck, CircleAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { KpiCard, PageHeading, SeverityBadge, StatusBadge } from '../components/UI';
import { useApp } from '../context/AppContext';
import { downloadCsv } from '../utils/exportCsv';

type TabId = 'all' | 'critical' | 'risk' | 'action';
const seededIncidentIds = new Set(['INC-1001', 'INC-1002', 'INC-1003', 'INC-1004', 'INC-1005']);
const seededCriticalIds = new Set(['INC-1001', 'INC-1004']);
const seededRiskIds = new Set(['INC-1001', 'INC-1002', 'INC-1003', 'INC-1004', 'INC-1005']);
const seededActionIds = new Set(['INC-1002', 'INC-1005']);

export function ControlTower() {
  const { state, globalSearch, selectedIncidentId, setSelectedIncidentId, refresh } = useApp();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabId>('all');
  const [severityFilter, setSeverityFilter] = useState('All severities');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [period, setPeriod] = useState('Last 24 Hours');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshed, setRefreshed] = useState(false);

  const resolvedSeedCount = state.incidents.filter((incident) => seededIncidentIds.has(incident.id) && incident.status === 'Resolved').length;
  const newActiveIncidents = state.incidents.filter((incident) => !seededIncidentIds.has(incident.id) && incident.status !== 'Resolved');
  const activeIncidentCount = 24 - resolvedSeedCount + newActiveIncidents.length;
  const criticalIncidentCount = 5 - state.incidents.filter((incident) => seededCriticalIds.has(incident.id) && incident.status === 'Resolved').length + newActiveIncidents.filter((incident) => incident.severity === 'P1 CRITICAL').length;
  const highRiskCount = 8 - state.incidents.filter((incident) => seededRiskIds.has(incident.id) && incident.status === 'Resolved').length + newActiveIncidents.filter((incident) => ['P1 CRITICAL', 'P2 HIGH'].includes(incident.severity)).length;
  const actionStatuses = ['Action Required', 'Pending Approval'];
  const actionCount = 6 - state.incidents.filter((incident) => seededActionIds.has(incident.id) && !actionStatuses.includes(incident.status)).length + newActiveIncidents.filter((incident) => actionStatuses.includes(incident.status)).length;
  const pendingApprovalCount = 4 - state.incidents.filter((incident) => incident.id === 'INC-1005' && incident.status !== 'Pending Approval').length + newActiveIncidents.filter((incident) => incident.status === 'Pending Approval').length;
  const tabs: Array<{ id: TabId; label: string; count: string }> = [
    { id: 'all', label: 'All Incidents', count: String(activeIncidentCount) },
    { id: 'critical', label: 'Critical P1', count: String(criticalIncidentCount) },
    { id: 'risk', label: 'High SLA Risk', count: String(highRiskCount) },
    { id: 'action', label: 'Requires Action', count: String(actionCount) },
  ];

  const rows = useMemo(() => state.incidents.filter((incident) => {
    const query = globalSearch.trim().toLowerCase();
    const matchesSearch = !query || `${incident.id} ${incident.title} ${incident.shipmentId} ${incident.route} ${incident.status}`.toLowerCase().includes(query);
    const matchesSeverity = severityFilter === 'All severities' || incident.severity === severityFilter;
    const matchesStatus = statusFilter === 'All statuses' ? incident.status !== 'Resolved' : incident.status === statusFilter;
    const matchesTab = activeTab === 'all'
      || (activeTab === 'critical' && incident.severity === 'P1 CRITICAL')
      || (activeTab === 'risk' && ['P1 CRITICAL', 'P2 HIGH'].includes(incident.severity))
      || (activeTab === 'action' && ['Action Required', 'Pending Approval'].includes(incident.status));
    return matchesSearch && matchesSeverity && matchesStatus && matchesTab;
  }), [state.incidents, globalSearch, severityFilter, statusFilter, activeTab]);

  const exportReport = () => downloadCsv('opsrescue-control-tower.csv', state.incidents.map((incident) => ({
    Incident: incident.id, Title: incident.title, Shipment: incident.shipmentId, Route: incident.route,
    Severity: incident.severity, Status: incident.status, 'SLA Buffer': incident.slaBuffer,
  })));

  const handleRefresh = async () => {
    setRefreshing(true);
    setRefreshed(false);
    await refresh();
    setRefreshing(false);
    setRefreshed(true);
    window.setTimeout(() => setRefreshed(false), 2200);
  };

  const openIncident = (id: string) => {
    setSelectedIncidentId(id);
    navigate('/incidents');
  };

  return (
    <div className="page-stack">
      <PageHeading eyebrow="MODULE 08 / LIVE OPERATIONS" title="Control Tower" description="Real-time visibility across shipments, exceptions, and active recovery workflows."
        actions={<><select className="control-select period-select" value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Reporting period"><option>Last 24 Hours</option><option>Last 7 Days</option><option>Last 30 Days</option></select><button className="button button-secondary" onClick={() => void handleRefresh()} disabled={refreshing}><RefreshCw size={15} className={refreshing ? 'spin' : ''} />{refreshing ? 'Refreshing' : refreshed ? 'Updated' : 'Refresh'}</button><button className="button button-primary" onClick={exportReport}><ArrowDownToLine size={15} />Export Report</button></>} />

      <section className="kpi-grid" aria-label="Control Tower key metrics">
        <KpiCard label="ACTIVE INCIDENTS" value={String(activeIncidentCount).padStart(2, '0')} detail="+6 detected today • 100% triaged" icon={Activity} tone="blue" />
        <KpiCard label="CRITICAL INCIDENTS" value={String(criticalIncidentCount).padStart(2, '0')} detail="P1 CRITICAL • Immediate triage" icon={ShieldAlert} tone="red" />
        <KpiCard label="HIGH SLA RISK" value={String(highRiskCount).padStart(2, '0')} detail="&lt; 2 hrs buffer" icon={Timer} tone="yellow" />
        <KpiCard label="PENDING APPROVALS" value={String(pendingApprovalCount).padStart(2, '0')} detail="Awaiting ops manager sign-off" icon={Clock3} tone="green" />
      </section>

      <section className="panel queue-panel">
        <div className="panel-heading queue-heading">
          <div><div className="panel-title-row"><h2>Active Incidents Queue</h2><span className="live-tag"><span />LIVE</span></div><p>Prioritized exceptions requiring operational attention</p></div>
          <div className="queue-controls"><span className="results-count">{rows.length} shown</span></div>
        </div>
        <div className="tab-row" role="tablist" aria-label="Incident queue views">
          {tabs.map((tab) => <button key={tab.id} className={`queue-tab ${activeTab === tab.id ? 'queue-tab-active' : ''}`} role="tab" aria-selected={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}>{tab.label}<span>{tab.count}</span></button>)}
        </div>
        <div className="filter-row">
          <div className="filter-caption"><Filter size={14} /> FILTERS</div>
          <select className="control-select filter-select" value={severityFilter} onChange={(event) => setSeverityFilter(event.target.value)} aria-label="Filter by severity"><option>All severities</option><option>P1 CRITICAL</option><option>P2 HIGH</option><option>P3 MEDIUM</option><option>P4 LOW</option></select>
          <select className="control-select filter-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status"><option>All statuses</option><option>Active Triage</option><option>Action Required</option><option>Investigating</option><option>Mitigating</option><option>Pending Approval</option><option>Resolved</option></select>
          <span className="filter-spacer" />
          <span className="last-sync"><span className="connection-dot" /> Updated just now</span>
        </div>
        <div className="table-scroll">
          <table className="data-table incident-table">
            <thead><tr><th>INCIDENT / SHIPMENT</th><th>ROUTE</th><th>SEVERITY</th><th>STATUS</th><th>LAST UPDATE</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {rows.map((incident) => <tr key={incident.id} className={selectedIncidentId === incident.id ? 'selected-row' : ''} onClick={() => setSelectedIncidentId(incident.id)}>
                <td><div className="table-main">{incident.id}<span className="table-subline">{incident.title} · {incident.shipmentId}</span></div></td>
                <td><span className="route-cell"><MapPin size={13} />{incident.route}</span></td>
                <td><SeverityBadge severity={incident.severity} /></td>
                <td><StatusBadge status={incident.status} /></td>
                <td className="table-muted">{incident.updatedAt ?? incident.createdAt}</td>
                <td><button className="table-action" onClick={(event) => { event.stopPropagation(); openIncident(incident.id); }}>View Details <ArrowRight size={14} /></button></td>
              </tr>)}
              {rows.length === 0 && <tr><td colSpan={6} className="empty-state">No incidents match the current filters.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-footer"><span>Showing {rows.length} of {activeIncidentCount} active records</span><button className="text-button" onClick={() => { setActiveTab('all'); setSeverityFilter('All severities'); setStatusFilter('All statuses'); }}>Reset filters</button></div>
      </section>

      <section className="live-grid" aria-label="Live operations summary">
        <article className="panel live-card route-overview">
          <div className="live-card-heading"><div><div className="eyebrow">NETWORK HEALTH</div><h3>Live Route Overview</h3></div><span className="mini-count">4 CORRIDORS MONITORED</span></div>
          <div className="route-status-list">
            <div className="route-status-item"><span className="route-line route-line-green" /><span className="route-name">Chennai → Bengaluru <small>NH-48 · 142.4 KM</small></span><span className="route-health route-health-yellow">DELAYED</span></div>
            <div className="route-status-item"><span className="route-line route-line-green" /><span className="route-name">Mumbai → Pune <small>NH-48 · 148 KM</small></span><span className="route-health route-health-green">ON TRACK</span></div>
            <div className="route-status-item"><span className="route-line route-line-green" /><span className="route-name">Delhi → Jaipur <small>NH-48 · 281 KM</small></span><span className="route-health route-health-green">ON TRACK</span></div>
            <div className="route-status-item"><span className="route-line route-line-green" /><span className="route-name">BLR → Coimbatore <small>NH-948 · 356 KM</small></span><span className="route-health route-health-blue">RECOVERY</span></div>
          </div>
          <div className="card-footnote"><span><MapPin size={13} /> India network</span><span>4 active corridors <ArrowRight size={13} /></span></div>
        </article>

        <article className="panel live-card sla-card">
          <div className="live-card-heading"><div><div className="eyebrow">SHIPMENT HEALTH</div><h3>SLA Risk Distribution</h3></div><span className="mini-count">24 SHIPMENTS</span></div>
          <div className="sla-bars">
            <div className="sla-bar-row"><span>Critical</span><div className="sla-track"><i className="sla-fill sla-red" style={{ width: '21%' }} /></div><strong>05</strong></div>
            <div className="sla-bar-row"><span>High risk</span><div className="sla-track"><i className="sla-fill sla-yellow" style={{ width: '33%' }} /></div><strong>08</strong></div>
            <div className="sla-bar-row"><span>Moderate</span><div className="sla-track"><i className="sla-fill sla-blue" style={{ width: '46%' }} /></div><strong>11</strong></div>
          </div>
          <div className="card-footnote"><span><CircleAlert size={13} /> Threshold: 2 hrs buffer</span><span>Risk model v2.4 <ArrowRight size={13} /></span></div>
        </article>

        <article className="panel live-card recovery-card">
          <div className="live-card-heading"><div><div className="eyebrow">INTERVENTIONS</div><h3>Active Recoveries</h3></div><span className="mini-count mini-count-blue">3 IN-FLIGHT</span></div>
          <div className="recovery-highlight"><span className="recovery-icon"><Truck size={17} /></span><div><strong>SHP-1042 · Express Transshipment</strong><small>Relief Reefer TRK-914 · GPS verified</small></div><span className="recovery-eta">ETA 11:24 AM</span></div>
          <div className="recovery-item"><span className="recovery-step-dot" /><span><strong>SHP-1103</strong><small>Cold-chain transfer · Coimbatore</small></span><span className="recovery-tag">IN PROGRESS</span></div>
          <div className="recovery-item"><span className="recovery-step-dot recovery-step-yellow" /><span><strong>SHP-1081</strong><small>Driver assistance · NH-48</small></span><span className="recovery-tag">DISPATCHED</span></div>
          <div className="card-footnote"><span><Activity size={13} /> Recovery execution live</span><span>View all <ArrowRight size={13} /></span></div>
        </article>
      </section>
    </div>
  );
}
