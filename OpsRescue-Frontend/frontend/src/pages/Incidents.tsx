import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, Clock3, FileText, Plus, RefreshCw, ShieldAlert, Siren, Stethoscope, Timer } from 'lucide-react';
import { KpiCard, Modal, PageHeading, SeverityBadge, StatusBadge } from '../components/UI';
import { FilterBar, type FilterChip } from '../components/FilterBar';
import { useApp } from '../context/AppContext';
import type { Incident, IncidentStatus, Severity } from '../types';
import { formatIstDateTime, formatIstTime } from '../utils/time';
import { useNavigate, useSearchParams } from 'react-router-dom';

const workflow: IncidentStatus[] = ['Investigating', 'Mitigating', 'Resolved'];

export function Incidents() {
  const { state, globalSearch, setGlobalSearch, selectedIncidentId, setSelectedIncidentId, setIncidentStatus, addNote, createIncident, refresh } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [showCreate, setShowCreate] = useState(false);
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All Severities');
  const [statusFilter, setStatusFilter] = useState('All Statuses');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [refreshing, setRefreshing] = useState(false);
  const [formError, setFormError] = useState('');
  const selected = state.incidents.find((incident) => incident.id === selectedIncidentId) ?? state.incidents[0];
  const timeline = selected ? state.timelines[selected.id] ?? [] : [];

  useEffect(() => {
    const requestedId = searchParams.get('incidentId');
    if (requestedId && state.incidents.some((incident) => incident.id === requestedId)) setSelectedIncidentId(requestedId);
  }, [searchParams, state.incidents, setSelectedIncidentId]);

  const criticalCount = state.incidents.filter((i) => i.severity.toUpperCase().includes('P1') || i.severity.toUpperCase().includes('CRITICAL')).length;
  const diagnosedCount = state.incidents.filter((i) => i.rootCause && !i.rootCause.toLowerCase().includes('pending')).length;
  const diagnosedPct = state.incidents.length > 0 ? Math.round((diagnosedCount / state.incidents.length) * 100) : 0;

  const filtered = useMemo(() => state.incidents.filter((incident) => {
    const query = `${globalSearch} ${search}`.trim().toLowerCase();
    const severity = incident.severity.toUpperCase();
    const matchesSeverity = severityFilter === 'All Severities'
      || (severityFilter === 'P1 Critical' && (severity.includes('P1') || severity.includes('CRITICAL')))
      || (severityFilter === 'P2 High' && (severity.includes('P2') || severity.includes('HIGH')))
      || (severityFilter === 'P3 Medium' && (severity.includes('P3') || severity.includes('MEDIUM')))
      || (severityFilter === 'P4 Low' && (severity.includes('P4') || severity.includes('LOW')));
    const matchesStatus = statusFilter === 'All Statuses'
      || incident.status.toLowerCase() === statusFilter.toLowerCase();
    const matchesSearch = !query || `${incident.id} ${incident.title} ${incident.shipmentId} ${incident.route} ${incident.status}`.toLowerCase().includes(query);
    return matchesSearch && matchesSeverity && matchesStatus;
  }).sort((a, b) => {
    const aNumber = Number.parseInt(a.id.replace(/\D/g, ''), 10) || 0;
    const bNumber = Number.parseInt(b.id.replace(/\D/g, ''), 10) || 0;
    return sortOrder === 'desc' ? bNumber - aNumber : aNumber - bNumber;
  }), [state.incidents, globalSearch, search, severityFilter, statusFilter, sortOrder]);

  const filtersActive = Boolean(globalSearch.trim() || search.trim()) || severityFilter !== 'All Severities' || statusFilter !== 'All Statuses' || sortOrder !== 'desc';
  const resetFilters = () => {
    setGlobalSearch('');
    setSearch('');
    setSeverityFilter('All Severities');
    setStatusFilter('All Statuses');
    setSortOrder('desc');
  };
  const filterChips: FilterChip[] = [];
  if (globalSearch.trim()) filterChips.push({ id: 'global-search', label: `Global search: ${globalSearch.trim()}`, onRemove: () => setGlobalSearch('') });
  if (search.trim()) filterChips.push({ id: 'search', label: `Search: ${search.trim()}`, onRemove: () => setSearch('') });
  if (severityFilter !== 'All Severities') filterChips.push({ id: 'severity', label: `Severity: ${severityFilter}`, onRemove: () => setSeverityFilter('All Severities') });
  if (statusFilter !== 'All Statuses') filterChips.push({ id: 'status', label: `Status: ${statusFilter}`, onRemove: () => setStatusFilter('All Statuses') });
  if (sortOrder !== 'desc') filterChips.push({ id: 'sort', label: 'Oldest first', onRemove: () => setSortOrder('desc') });

  const submitNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || !note.trim()) return;
    await addNote(selected.id, note.trim());
    setNote('');
  };

  const submitIncident = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const shipmentId = String(form.get('shipmentId') ?? '').trim();
    const route = String(form.get('route') ?? '').trim();
    if (!title || !shipmentId || !route) { setFormError('Complete all required fields.'); return; }
    const id = `INC-${String(Date.now()).slice(-4)}`;
    const incident: Incident = {
      id, title, shipmentId, route,
      severity: String(form.get('severity') ?? 'P2 HIGH') as Severity,
      status: 'Active Triage', eventId: 'MANUAL', type: title,
      carrier: 'Assignment pending', driver: 'Awaiting confirmation', vehicle: '—', cargo: 'General cargo',
      cargoValue: 'Pending assessment', contractualRisk: 'Pending assessment', targetSla: 'To be confirmed',
      slaBuffer: 'Under review', createdAt: new Date().toISOString(),
      rootCause: 'Initial investigation pending.',
    };
    await createIncident(incident);
    setFormError('');
    setShowCreate(false);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  return (
    <div className="page-stack incidents-page">
      <PageHeading eyebrow="MODULE 07 / INVESTIGATION" title="Incident Management" description="Coordinate response, diagnose root cause and record every intervention."
        actions={<><button className="button button-secondary" onClick={() => void handleRefresh()} disabled={refreshing}><RefreshCw size={15} className={refreshing ? 'spin' : ''} />Refresh</button><button className="button button-primary" onClick={() => { setFormError(''); setShowCreate(true); }}><Plus size={16} />Declare Manual Incident</button></>} />

      <section className="kpi-grid" aria-label="Incident management metrics">
        <KpiCard label="TOTAL INCIDENTS" value={String(state.incidents.length).padStart(2, '0')} detail="Live MySQL incident records" icon={Siren} tone="blue" />
        <KpiCard label="CRITICAL (P1)" value={String(criticalCount).padStart(2, '0')} detail="Immediate response required" icon={ShieldAlert} tone="red" />
        <KpiCard label="OPEN CASES" value={String(state.incidents.filter((i) => i.status !== 'Resolved').length).padStart(2, '0')} detail="Non-resolved operational cases" icon={Timer} tone="yellow" />
        <KpiCard label="DIAGNOSED ROOT CAUSE" value={`${diagnosedPct}%`} detail="Across tracked incidents" icon={Stethoscope} tone="green" />
      </section>

      <section className="panel incident-queue-panel">
        <div className="panel-heading queue-heading">
          <div><h2>Incident Queue</h2><p>Select an incident to inspect its dossier and lifecycle.</p></div>
        </div>
        <FilterBar
          queueLabel="incidents"
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search incident ID, title, shipment, route, or status"
          severity={severityFilter}
          onSeverityChange={setSeverityFilter}
          severityOptions={[{ value: 'All Severities', label: 'All severities' }, { value: 'P1 Critical', label: 'P1 Critical' }, { value: 'P2 High', label: 'P2 High' }, { value: 'P3 Medium', label: 'P3 Medium' }, { value: 'P4 Low', label: 'P4 Low' }]}
          status={statusFilter}
          onStatusChange={setStatusFilter}
          statusOptions={[{ value: 'All Statuses', label: 'All statuses' }, { value: 'Active Triage', label: 'Active triage' }, { value: 'Action Required', label: 'Action required' }, { value: 'Investigating', label: 'Investigating' }, { value: 'Mitigating', label: 'Mitigating' }, { value: 'Pending Approval', label: 'Pending approval' }, { value: 'Escalated', label: 'Escalated' }, { value: 'Resolved', label: 'Resolved' }]}
          sort={sortOrder}
          onSortChange={(value) => setSortOrder(value as 'desc' | 'asc')}
          sortOptions={[{ value: 'desc', label: 'Newest first' }, { value: 'asc', label: 'Oldest first' }]}
          countLabel={`Showing ${filtered.length} of ${state.incidents.length} incidents`}
          resetDisabled={!filtersActive}
          onReset={resetFilters}
          chips={filterChips}
        />
        <div className="table-scroll">
          <table className="data-table incidents-table">
            <thead><tr><th>INCIDENT</th><th>SHIPMENT / ROUTE</th><th>SEVERITY</th><th>STATUS</th><th>CREATED</th></tr></thead>
            <tbody>{filtered.map((incident) => <tr key={incident.id} className={selected?.id === incident.id ? 'selected-row' : ''} onClick={() => setSelectedIncidentId(incident.id)}>
              <td><div className="table-main">{incident.id}<span className="table-subline">{incident.title}</span></div></td>
              <td><div className="table-main">{incident.shipmentId}<span className="table-subline">{incident.route}</span></div></td>
              <td><SeverityBadge severity={incident.severity} /></td>
              <td><StatusBadge status={incident.status} /></td>
              <td className="table-muted">{formatIstTime(incident.createdAt)}</td>
            </tr>)}{filtered.length === 0 && <tr><td colSpan={5} className="empty-state"><div className="queue-empty-state"><span>{state.incidents.length === 0 ? 'No incidents are available yet.' : 'No incidents match the current filters.'}</span>{filtersActive && <button type="button" className="filter-empty-action" onClick={resetFilters}>Clear filters</button>}</div></td></tr>}</tbody>
          </table>
        </div>
      </section>

      {selected && <section className="dossier-section">
        <div className="dossier-title-row"><div><div className="eyebrow">INVESTIGATION DOSSIER</div><h2>{selected.id} <span>·</span> {selected.title}</h2></div><div className="dossier-title-actions"><StatusBadge status={selected.status} /><button className="icon-button dossier-more" aria-label="Dossier actions"><FileText size={16} /></button></div></div>
        <div className="workflow-row"><span className="workflow-label">INCIDENT WORKFLOW</span>{workflow.map((status, index) => <div className="workflow-step-wrap" key={status}><button className={`workflow-button ${selected.status === status ? 'workflow-current' : selected.status === 'Resolved' || (selected.status === 'Mitigating' && index === 0) ? 'workflow-complete' : ''}`} onClick={() => void setIncidentStatus(selected.id, status)}><span className="workflow-step-number">{index + 1}</span>{status}</button>{index < workflow.length - 1 && <span className="workflow-connector" />}</div>)}</div>
        <div className="advisory-banner"><span className="advisory-icon"><ShieldAlert size={15} /></span><div><strong>Rule-Governed AI Incident Summary <span>(Advisory Only)</span></strong><p>{selected.rootCause} Recommendations are advisory and require operator review.</p></div><span className="advisory-label">HUMAN REVIEW REQUIRED</span></div>
        <div className="dossier-grid">
          <article className="panel dossier-card">
            <div className="dossier-card-heading"><div><div className="eyebrow">INCIDENT RECORD</div><h3>Operational Context</h3></div><span className="record-id">{selected.id}</span></div>
            <div className="dossier-facts">
              <div className="dossier-fact"><span>ORIGIN EVENT</span><button className="text-button" type="button" onClick={() => selected.eventId && navigate(`/events?eventId=${encodeURIComponent(selected.eventId)}`)}>{selected.eventId || 'MANUAL'} →</button></div>
              <div className="dossier-fact"><span>SHIPMENT</span><strong>{selected.shipmentId}</strong><small>{selected.cargo}</small></div>
              <div className="dossier-fact"><span>ROUTE</span><strong>{selected.route}</strong><small>Target SLA {selected.targetSla} · Buffer {selected.slaBuffer}</small></div>
              <div className="dossier-fact"><span>CARRIER / DRIVER</span><strong>{selected.carrier} · {selected.driver}</strong><small>{selected.vehicle}</small></div>
              <div className="dossier-value-row"><div><span>CARGO VALUE AT RISK</span><strong>{selected.cargoValue}</strong></div><div><span>CONTRACTUAL RISK</span><strong>{selected.contractualRisk}</strong></div></div>
            </div>
            <form className="note-form" onSubmit={(e) => void submitNote(e)}><label htmlFor="investigation-note">ADD INVESTIGATION NOTE</label><div className="note-entry"><textarea id="investigation-note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Record an observation, contact attempt, or decision…" rows={3} /><button className="button button-primary" type="submit" disabled={!note.trim()}>Add Note<ArrowRight size={14} /></button></div><small>Notes are persisted to the incident lifecycle log in MySQL.</small></form>
          </article>

          <article className="panel timeline-card">
            <div className="dossier-card-heading"><div><div className="eyebrow">AUDIT TRAIL</div><h3>Lifecycle Timeline</h3></div><span className="timeline-count">{timeline.length} ENTRIES</span></div>
            <div className="timeline-list">{timeline.map((entry) => <div className={`timeline-entry timeline-${entry.tone}`} key={entry.id}><div className="timeline-marker" /><div className="timeline-content"><div className="timeline-meta"><strong>{entry.title}</strong><time>{formatIstDateTime(entry.time)}</time></div><p>{entry.detail}</p></div></div>)}{timeline.length === 0 && <div className="timeline-empty">No lifecycle activity has been recorded.</div>}</div>
            <div className="timeline-footer"><Clock3 size={13} /> All timestamps shown in IST (UTC+5:30) <span>·</span> Persisted in MySQL audit trail</div>
          </article>
        </div>
      </section>}

      {showCreate && <Modal title="Declare Manual Incident" description="Create and persist an incident record in MySQL for immediate triage." onClose={() => setShowCreate(false)}>
        <form className="form-stack" onSubmit={(e) => void submitIncident(e)}>
          <label className="field-label">Incident title<input name="title" placeholder="e.g. Cold-Chain Delay" required /></label>
          <div className="form-two-col"><label className="field-label">Shipment ID<input name="shipmentId" placeholder="SHP-1200" required /></label><label className="field-label">Severity<select name="severity" defaultValue="P2 HIGH"><option>P1 CRITICAL</option><option>P2 HIGH</option><option>P3 MEDIUM</option><option>P4 LOW</option></select></label></div>
          <label className="field-label">Route<input name="route" placeholder="Origin → Destination" required /></label>
          {formError && <p className="form-error">{formError}</p>}
          <div className="modal-footer"><span className="modal-footnote">Created in Active Triage status.</span><button className="button button-primary" type="submit"><Plus size={15} />Declare Incident</button></div>
        </form>
      </Modal>}
    </div>
  );
}
