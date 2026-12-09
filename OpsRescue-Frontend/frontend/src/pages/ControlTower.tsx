import { useMemo, useState } from 'react';
import { Activity, ArrowDownToLine, ArrowRight, Clock3, Filter, MapPin, RefreshCw, ShieldAlert, Timer, Truck, CircleAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { KpiCard, PageHeading, SeverityBadge, StatusBadge } from '../components/UI';
import { useApp } from '../context/AppContext';
import { downloadCsv } from '../utils/exportCsv';

type TabId = 'all' | 'critical' | 'risk' | 'action';

export function ControlTower() {
  const { state, controlTower, globalSearch, selectedIncidentId, setSelectedIncidentId, refresh } = useApp();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabId>('all');
  const [severityFilter, setSeverityFilter] = useState('All severities');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [period, setPeriod] = useState('Last 24 Hours');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshed, setRefreshed] = useState(false);

  const nonResolved = state.incidents.filter((i) => i.status !== 'Resolved');
  const activeIncidentCount = controlTower?.kpis.totalActiveDisruptions ?? nonResolved.length;
  const criticalIncidentCount = controlTower?.kpis.criticalP1Count
    ?? nonResolved.filter((i) => i.severity.toUpperCase().includes('P1') || i.severity.toUpperCase().includes('CRITICAL')).length;
  const highRiskCount = controlTower?.kpis.imminentSlaBreachesCount
    ?? nonResolved.filter((i) => i.severity.toUpperCase().includes('P1') || i.severity.toUpperCase().includes('P2')).length;
  const pendingApprovalCount = controlTower?.kpis.pendingApprovalsCount
    ?? nonResolved.filter((i) => ['Action Required', 'Pending Approval'].includes(i.status)).length;
  const actionCount = nonResolved.filter((i) => ['Action Required', 'Pending Approval'].includes(i.status)).length;

  const tabs: Array<{ id: TabId; label: string; count: string }> = [
    { id: 'all', label: 'All Incidents', count: String(activeIncidentCount) },
    { id: 'critical', label: 'Critical P1', count: String(criticalIncidentCount) },
    { id: 'risk', label: 'High SLA Risk', count: String(highRiskCount) },
    { id: 'action', label: 'Requires Action', count: String(actionCount) },
  ];

  const rows = useMemo(() => state.incidents.filter((incident) => {
    const query = globalSearch.trim().toLowerCase();
    const matchesSearch = !query || `${incident.id} ${incident.title} ${incident.shipmentId} ${incident.route} ${incident.status}`.toLowerCase().includes(query);
    const sevUpper = incident.severity.toUpperCase();
    const matchesSeverity = severityFilter === 'All severities'
      || (severityFilter === 'P1 CRITICAL' && sevUpper.includes('P1'))
      || (severityFilter === 'P2 HIGH' && sevUpper.includes('P2'))
      || (severityFilter === 'P3 MEDIUM' && sevUpper.includes('P3'))
      || (severityFilter === 'P4 LOW' && sevUpper.includes('P4'))
      || incident.severity === severityFilter;
    const matchesStatus = statusFilter === 'All statuses' ? incident.status !== 'Resolved' : incident.status === statusFilter;
    const matchesTab = activeTab === 'all'
      || (activeTab === 'critical' && (sevUpper.includes('P1') || sevUpper.includes('CRITICAL')))
      || (activeTab === 'risk' && (sevUpper.includes('P1') || sevUpper.includes('P2') || sevUpper.includes('CRITICAL') || sevUpper.includes('HIGH')))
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

  const slaDist = controlTower?.slaDistribution ?? {
    criticalBreachRisk: criticalIncidentCount,
    elevatedRisk: Math.max(0, activeIncidentCount - criticalIncidentCount),
    managedRisk: 0,
  };
  const slaTotal = Math.max(1, slaDist.criticalBreachRisk + slaDist.elevatedRisk + slaDist.managedRisk);
  const fleet = controlTower?.fleetReadiness ?? [];

  return (
    <div className="page-stack">
      <PageHeading eyebrow="MODULE 08 / LIVE OPERATIONS" title="Control Tower" description="Real-time visibility across shipments, exceptions, and active recovery workflows."
        actions={<><select className="control-select period-select" value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Reporting period"><option>Last 24 Hours</option><option>Last 7 Days</option><option>Last 30 Days</option></select><button className="button button-secondary" onClick={() => navigate('/live-map')}><MapPin size={15} />Live Map</button><button className="button button-secondary" onClick={() => void handleRefresh()} disabled={refreshing}><RefreshCw size={15} className={refreshing ? 'spin' : ''} />{refreshing ? 'Refreshing' : refreshed ? 'Updated' : 'Refresh'}</button><button className="button button-primary" onClick={exportReport}><ArrowDownToLine size={15} />Export Report</button></>} />

      <section className="kpi-grid" aria-label="Control Tower key metrics">
        <KpiCard label="ACTIVE INCIDENTS" value={String(activeIncidentCount).padStart(2, '0')} detail={controlTower ? `Exposure: ${controlTower.kpis.totalRevenueAtRiskFormatted}` : 'Live operational feed'} icon={Activity} tone="blue" />
        <KpiCard label="CRITICAL INCIDENTS" value={String(criticalIncidentCount).padStart(2, '0')} detail="P1 CRITICAL · Immediate triage" icon={ShieldAlert} tone="red" />
        <KpiCard label="IMMINENT SLA RISK" value={String(highRiskCount).padStart(2, '0')} detail={controlTower ? `Trust score: ${controlTower.kpis.averageTrustScorePct}%` : '< 30 mins buffer'} icon={Timer} tone="yellow" />
        <KpiCard label="PENDING APPROVALS" value={String(pendingApprovalCount).padStart(2, '0')} detail={`${controlTower?.kpis.activeRecoveriesCount ?? 0} active recoveries`} icon={Clock3} tone="green" />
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
          <select className="control-select filter-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status"><option>All statuses</option><option>Active Triage</option><option>Action Required</option><option>Investigating</option><option>Mitigating</option><option>Dispatched</option><option>Pending Approval</option><option>Resolved</option></select>
          <span className="filter-spacer" />
          <span className="last-sync"><span className="connection-dot" /> {controlTower?.systemStatus.signalRHubStatus ?? 'Synced with API'}</span>
        </div>
        <div className="table-scroll">
          <table className="data-table incident-table">
            <thead><tr><th>INCIDENT / SHIPMENT</th><th>ROUTE</th><th>SEVERITY</th><th>STATUS</th><th>SLA BUFFER</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {rows.map((incident) => <tr key={incident.id} className={selectedIncidentId === incident.id ? 'selected-row' : ''} onClick={() => setSelectedIncidentId(incident.id)}>
                <td><div className="table-main">{incident.id}<span className="table-subline">{incident.title} · {incident.shipmentId}</span></div></td>
                <td><span className="route-cell"><MapPin size={13} />{incident.route}</span></td>
                <td><SeverityBadge severity={incident.severity} /></td>
                <td><StatusBadge status={incident.status} /></td>
                <td className="table-muted">{incident.slaBuffer}</td>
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
          <div className="live-card-heading"><div><div className="eyebrow">NETWORK HEALTH</div><h3>Live Route Overview</h3></div><span className="mini-count">{state.incidents.length} ACTIVE CORRIDORS</span></div>
          <div className="route-status-list">
            {state.incidents.slice(0, 4).map((inc) => {
              const healthClass = inc.status === 'Dispatched' || inc.status === 'Mitigating'
                ? 'route-health-blue'
                : inc.severity.toUpperCase().includes('P1') || inc.severity.toUpperCase().includes('CRITICAL')
                  ? 'route-health-yellow'
                  : 'route-health-green';
              return (
                <div className="route-status-item" key={inc.id}>
                  <span className="route-line route-line-green" />
                  <span className="route-name">{inc.shipmentId} <small>{inc.route}</small></span>
                  <span className={`route-health ${healthClass}`}>{inc.status.toUpperCase()}</span>
                </div>
              );
            })}
          </div>
          <div className="card-footnote"><span><MapPin size={13} /> India network</span><button className="text-button" onClick={() => navigate('/live-map')}>Open live map <ArrowRight size={13} /></button></div>
        </article>

        <article className="panel live-card sla-card">
          <div className="live-card-heading"><div><div className="eyebrow">SHIPMENT HEALTH</div><h3>SLA Risk Distribution</h3></div><span className="mini-count">{slaTotal} INCIDENTS</span></div>
          <div className="sla-bars">
            <div className="sla-bar-row"><span>Critical</span><div className="sla-track"><i className="sla-fill sla-red" style={{ width: `${Math.round((slaDist.criticalBreachRisk / slaTotal) * 100)}%` }} /></div><strong>{String(slaDist.criticalBreachRisk).padStart(2, '0')}</strong></div>
            <div className="sla-bar-row"><span>Elevated</span><div className="sla-track"><i className="sla-fill sla-yellow" style={{ width: `${Math.round((slaDist.elevatedRisk / slaTotal) * 100)}%` }} /></div><strong>{String(slaDist.elevatedRisk).padStart(2, '0')}</strong></div>
            <div className="sla-bar-row"><span>Managed</span><div className="sla-track"><i className="sla-fill sla-blue" style={{ width: `${Math.round((slaDist.managedRisk / slaTotal) * 100)}%` }} /></div><strong>{String(slaDist.managedRisk).padStart(2, '0')}</strong></div>
          </div>
          <div className="card-footnote"><span><CircleAlert size={13} /> {controlTower?.systemStatus.activeCausalEngine ?? 'Active Causal Engine'}</span><span>Live SLA Risk <ArrowRight size={13} /></span></div>
        </article>

        <article className="panel live-card recovery-card">
          <div className="live-card-heading"><div><div className="eyebrow">INTERVENTIONS</div><h3>Active Recoveries &amp; Fleet</h3></div><span className="mini-count mini-count-blue">{controlTower?.kpis.activeRecoveriesCount ?? fleet.length} IN-FLIGHT</span></div>
          {fleet.length > 0 ? (
            <>
              <div className="recovery-highlight"><span className="recovery-icon"><Truck size={17} /></span><div><strong>{fleet[0].partnerName}</strong><small>{fleet[0].vehicleId} · {fleet[0].location}</small></div><span className="recovery-eta">ETA {fleet[0].etaToCorridor}</span></div>
              {fleet.slice(1).map((item, idx) => (
                <div className="recovery-item" key={`${item.vehicleId}-${idx}`}><span className="recovery-step-dot" /><span><strong>{item.vehicleId}</strong><small>{item.specialization} · {item.location}</small></span><span className="recovery-tag">{item.status}</span></div>
              ))}
            </>
          ) : (
            <div className="recovery-item"><span>No active recovery units dispatched.</span></div>
          )}
          <div className="card-footnote"><span><Activity size={13} /> Recovery execution live</span><button className="text-button" onClick={() => navigate('/integrations/recovery-execution')}>Manage execution <ArrowRight size={13} /></button></div>
        </article>
      </section>
    </div>
  );
}
