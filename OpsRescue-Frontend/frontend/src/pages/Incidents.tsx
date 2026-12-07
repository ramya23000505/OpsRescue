import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, Clock3, FileText, Plus, RefreshCw, ShieldAlert, Siren, Stethoscope, Timer } from 'lucide-react';
import { KpiCard, Modal, PageHeading, SeverityBadge, StatusBadge } from '../components/UI';
import { useApp } from '../context/AppContext';
import type { Incident, IncidentStatus, Severity } from '../types';

const workflow: IncidentStatus[] = ['Investigating', 'Mitigating', 'Resolved'];

export function Incidents() {
  const { state, globalSearch, selectedIncidentId, setSelectedIncidentId, setIncidentStatus, addNote, createIncident, refresh } = useApp();
  const [showCreate, setShowCreate] = useState(false);
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [formError, setFormError] = useState('');
  const selected = state.incidents.find((incident) => incident.id === selectedIncidentId) ?? state.incidents[0];
  const timeline = selected ? state.timelines[selected.id] ?? [] : [];

  const criticalCount = state.incidents.filter((i) => i.severity.toUpperCase().includes('P1') || i.severity.toUpperCase().includes('CRITICAL')).length;
  const diagnosedCount = state.incidents.filter((i) => i.rootCause && !i.rootCause.toLowerCase().includes('pending')).length;
  const diagnosedPct = state.incidents.length > 0 ? Math.round((diagnosedCount / state.incidents.length) * 100) : 0;

  const filtered = useMemo(() => state.incidents.filter((incident) => {
    const query = `${globalSearch} ${search}`.trim().toLowerCase();
    return !query || `${incident.id} ${incident.title} ${incident.shipmentId} ${incident.route} ${incident.status}`.toLowerCase().includes(query);
  }), [state.incidents, globalSearch, search]);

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
      slaBuffer: 'Under review', createdAt: new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(new Date()),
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
        <KpiCard label="ACTIVE TRIAGE" value={String(state.incidents.filter((i) => i.status !== 'Resolved').length).padStart(2, '0')} detail="Open operational cases" icon={Timer} tone="yellow" />
        <KpiCard label="DIAGNOSED ROOT CAUSE" value={`${diagnosedPct}%`} detail="Across tracked incidents" icon={Stethoscope} tone="green" />
      </section>

      <section className="panel incident-queue-panel">
        <div className="panel-heading queue-heading">
          <div><div className="panel-title-row"><h2>Incident Queue</h2><span className="queue-count-label">{state.incidents.length} records</span></div><p>Select an incident to inspect its dossier and lifecycle.</p></div>
          <label className="table-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter incidents" aria-label="Filter incident queue" /></label>
        </div>
        <div className="table-scroll">
          <table className="data-table incidents-table">
            <thead><tr><th>INCIDENT</th><th>SHIPMENT / ROUTE</th><th>SEVERITY</th><th>STATUS</th><th>CREATED</th></tr></thead>
            <tbody>{filtered.map((incident) => <tr key={incident.id} className={selected?.id === incident.id ? 'selected-row' : ''} onClick={() => setSelectedIncidentId(incident.id)}>
              <td><div className="table-main">{incident.id}<span className="table-subline">{incident.title}</span></div></td>
              <td><div className="table-main">{incident.shipmentId}<span className="table-subline">{incident.route}</span></div></td>
              <td><SeverityBadge severity={incident.severity} /></td>
              <td><StatusBadge status={incident.status} /></td>
              <td className="table-muted">{incident.createdAt}</td>
            </tr>)}{filtered.length === 0 && <tr><td colSpan={5} className="empty-state">No incidents match your search.</td></tr>}</tbody>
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
              <div className="dossier-fact"><span>ORIGIN EVENT</span><strong>{selected.eventId}</strong></div>
              <div className="dossier-fact"><span>SHIPMENT</span><strong>{selected.shipmentId}</strong><small>{selected.cargo}</small></div>
              <div className="dossier-fact"><span>ROUTE</span><strong>{selected.route}</strong><small>Target SLA {selected.targetSla} · Buffer {selected.slaBuffer}</small></div>
              <div className="dossier-fact"><span>CARRIER / DRIVER</span><strong>{selected.carrier} · {selected.driver}</strong><small>{selected.vehicle}</small></div>
              <div className="dossier-value-row"><div><span>CARGO VALUE AT RISK</span><strong>{selected.cargoValue}</strong></div><div><span>CONTRACTUAL RISK</span><strong>{selected.contractualRisk}</strong></div></div>
            </div>
            <form className="note-form" onSubmit={(e) => void submitNote(e)}><label htmlFor="investigation-note">ADD INVESTIGATION NOTE</label><div className="note-entry"><textarea id="investigation-note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Record an observation, contact attempt, or decision…" rows={3} /><button className="button button-primary" type="submit" disabled={!note.trim()}>Add Note<ArrowRight size={14} /></button></div><small>Notes are persisted to the incident lifecycle log in MySQL.</small></form>
          </article>

          <article className="panel timeline-card">
            <div className="dossier-card-heading"><div><div className="eyebrow">AUDIT TRAIL</div><h3>Lifecycle Timeline</h3></div><span className="timeline-count">{timeline.length} ENTRIES</span></div>
            <div className="timeline-list">{timeline.map((entry) => <div className={`timeline-entry timeline-${entry.tone}`} key={entry.id}><div className="timeline-marker" /><div className="timeline-content"><div className="timeline-meta"><strong>{entry.title}</strong><time>{entry.time}</time></div><p>{entry.detail}</p></div></div>)}{timeline.length === 0 && <div className="timeline-empty">No lifecycle activity has been recorded.</div>}</div>
            <div className="timeline-footer"><Clock3 size={13} /> All timestamps shown in UTC/IST <span>·</span> Persisted in MySQL audit trail</div>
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
