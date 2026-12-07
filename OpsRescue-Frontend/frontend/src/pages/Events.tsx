import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, Clock3, Filter, Plus, Radio, RefreshCw, ShieldAlert, Siren, SlidersHorizontal, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { KpiCard, Modal, PageHeading, SeverityBadge, StatusBadge } from '../components/UI';
import { useApp } from '../context/AppContext';
import type { EventRecord, Severity } from '../types';

const ruleDescriptions: Record<string, string> = {
  'STALL-02': 'Detects sustained vehicle idle or abnormal speed against route plan.',
  'TEMP-01': 'Flags reefer excursions outside the shipment temperature envelope.',
  'DWELL-04': 'Identifies unplanned dwell time at hubs, depots and geofences.',
};

export function Events() {
  const { state, globalSearch, selectedEventId, setSelectedEventId, createEvent, triageEvent, toggleRule, escalateEvent, refresh } = useApp();
  const navigate = useNavigate();
  const [showRules, setShowRules] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [severityFilter, setSeverityFilter] = useState('All severities');
  const [refreshing, setRefreshing] = useState(false);
  const [formError, setFormError] = useState('');

  const selectedEvent = state.events.find((event) => event.id === selectedEventId) ?? state.events[0];
  const totalEventCount = state.events.length;
  const anomalyCount = state.events.filter((e) => e.status !== 'Escalated').length;
  const criticalExceptionCount = state.events.filter((event) => event.severity.toUpperCase().includes('P1') || event.severity.toUpperCase().includes('CRITICAL')).length;
  const pendingTriageCount = state.events.filter((event) => ['Pending Triage', 'Active Triage'].includes(event.status)).length;
  const activeRuleCount = Object.values(state.rules).filter(Boolean).length;

  const filtered = useMemo(() => state.events.filter((event) => {
    const query = globalSearch.trim().toLowerCase();
    const matchesSearch = !query || `${event.id} ${event.title} ${event.shipmentId} ${event.cargo} ${event.route}`.toLowerCase().includes(query);
    return matchesSearch && (severityFilter === 'All severities' || event.severity === severityFilter);
  }), [state.events, globalSearch, severityFilter]);

  const submitManualEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const shipmentId = String(form.get('shipmentId') ?? '').trim();
    const route = String(form.get('route') ?? '').trim();
    if (!title || !shipmentId || !route) { setFormError('Complete all required fields.'); return; }
    const newEvent: EventRecord = {
      id: `EVT-${String(Date.now()).slice(-4)}`,
      time: new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(new Date()),
      title, shipmentId, route,
      cargo: String(form.get('cargo') ?? 'General cargo') || 'General cargo',
      quantity: String(form.get('quantity') ?? '—') || '—',
      severity: String(form.get('severity') ?? 'P2 HIGH') as Severity,
      status: 'Pending Triage', origin: 'Manual Operations Entry', rule: 'MANUAL',
    };
    await createEvent(newEvent);
    setFormError('');
    setShowCreate(false);
  };

  const escalate = async () => {
    if (!selectedEvent) return;
    const incidentId = await escalateEvent(selectedEvent.id);
    if (incidentId) navigate('/incidents');
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  return (
    <div className="page-stack">
      <PageHeading eyebrow="MODULE 01 / DETECTION" title="Event & Exception Detection" description="Surface operational anomalies early and move exceptions into a governed triage workflow."
        actions={<><button className="button button-secondary" onClick={() => setShowRules(true)}><SlidersHorizontal size={15} />Configure Detection Rules</button><button className="button button-primary" onClick={() => { setFormError(''); setShowCreate(true); }}><Plus size={16} />Manual Event Entry</button></>} />

      <section className="kpi-grid" aria-label="Event detection metrics">
        <KpiCard label="TOTAL EVENTS" value={totalEventCount.toLocaleString('en-US')} detail="Persisted in MySQL feed" icon={Radio} tone="blue" />
        <KpiCard label="ANOMALIES DETECTED" value={String(anomalyCount).padStart(2, '0')} detail="Active operational anomalies" icon={Zap} tone="yellow" />
        <KpiCard label="CRITICAL EXCEPTIONS" value={String(criticalExceptionCount).padStart(2, '0')} detail="P1 CRITICAL" icon={ShieldAlert} tone="red" />
        <KpiCard label="PENDING TRIAGE" value={String(pendingTriageCount).padStart(2, '0')} detail="Awaiting operator action" icon={Clock3} tone="green" />
      </section>

      <section className="panel queue-panel events-queue">
        <div className="panel-heading queue-heading">
          <div><div className="panel-title-row"><h2>Active Exception Queue</h2><span className="live-tag"><span />LIVE FEED</span></div><p>Latest events ranked by urgency and SLA impact · {activeRuleCount}/3 rules active</p></div>
          <div className="queue-controls"><span className="event-feed-status"><span className="connection-dot" />STREAM ACTIVE</span><button className="icon-button panel-refresh" aria-label="Refresh event feed" onClick={() => void handleRefresh()}><RefreshCw size={15} className={refreshing ? 'spin' : ''} /></button></div>
        </div>
        <div className="filter-row event-filter-row">
          <div className="filter-caption"><Filter size={14} /> FILTERS</div>
          <select className="control-select filter-select" value={severityFilter} onChange={(event) => setSeverityFilter(event.target.value)} aria-label="Filter events by severity"><option>All severities</option><option>P1 CRITICAL</option><option>P2 HIGH</option><option>P3 MEDIUM</option><option>P4 LOW</option></select>
          <span className="event-filter-note">Showing {filtered.length} latest exceptions</span>
        </div>
        <div className="table-scroll">
          <table className="data-table events-table">
            <thead><tr><th>EVENT / TIME</th><th>SHIPMENT / CARGO</th><th>ROUTE</th><th>SEVERITY</th><th>STATUS</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {filtered.map((event) => <tr key={event.id} className={selectedEvent?.id === event.id ? 'selected-row' : ''} onClick={() => setSelectedEventId(event.id)}>
                <td><div className="table-main">{event.id}<span className="table-subline">{event.time} · {event.title} · {event.rule}</span></div></td>
                <td><div className="table-main">{event.shipmentId}<span className="table-subline">{event.cargo} · {event.quantity}</span></div></td>
                <td><span className="route-cell">{event.route}</span></td>
                <td><SeverityBadge severity={event.severity} /></td>
                <td><StatusBadge status={event.status} /></td>
                <td><button className={`button button-small ${event.status === 'Triaged' ? 'button-tertiary' : 'button-secondary'}`} onClick={(clickEvent) => { clickEvent.stopPropagation(); void triageEvent(event.id); }}>{event.status === 'Triaged' ? 'Triaged' : 'Triage Event'}<ArrowRight size={13} /></button></td>
              </tr>)}
              {filtered.length === 0 && <tr><td colSpan={6} className="empty-state">No events match the current filters.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-footer"><span><Radio size={13} /> Event sources: IoT fleet sensors, partner EDI and route intelligence</span><span className="mono-footnote">SIGNALR REALTIME</span></div>
      </section>

      {selectedEvent && <section className="selected-event-bar">
        <div className="selected-event-icon"><Siren size={20} /></div>
        <div className="selected-event-copy"><div className="eyebrow">SELECTED EVENT DETAILS</div><strong>{selectedEvent.id} <span>·</span> {selectedEvent.title}</strong><small>Origin: {selectedEvent.origin} <span>•</span> {selectedEvent.route}</small></div>
        <div className="selected-event-priority"><span className="severity-indicator" />{selectedEvent.severity}</div>
        <button className="button button-primary" onClick={() => void escalate()}>Escalate to Incident Management<ArrowRight size={15} /></button>
      </section>}

      {showRules && <Modal title="Configure Detection Rules" description={`Manage anomaly rules. ${activeRuleCount} of 3 rules are currently active.`} onClose={() => setShowRules(false)}>
        <div className="rule-list">{Object.entries(ruleDescriptions).map(([rule, description]) => <div className="rule-row" key={rule}><div><strong>{rule}</strong><p>{description}</p></div><button type="button" role="switch" aria-checked={Boolean(state.rules[rule])} className={`toggle-switch ${state.rules[rule] ? 'toggle-on' : ''}`} onClick={() => toggleRule(rule)}><span /></button></div>)}</div>
        <div className="modal-footer"><span className="modal-footnote">Rule state is saved locally for this session.</span><button className="button button-primary" onClick={() => setShowRules(false)}>Done</button></div>
      </Modal>}

      {showCreate && <Modal title="Manual Event Entry" description="Persist a new operational event to the MySQL exception queue." onClose={() => setShowCreate(false)}>
        <form className="form-stack" onSubmit={(e) => void submitManualEvent(e)}>
          <label className="field-label">Event title<input name="title" placeholder="e.g. Critical Shipment Delay" required /></label>
          <div className="form-two-col"><label className="field-label">Shipment ID<input name="shipmentId" placeholder="SHP-1200" required /></label><label className="field-label">Cargo<input name="cargo" placeholder="Cargo description" defaultValue="General cargo" /></label></div>
          <div className="form-two-col"><label className="field-label">Quantity<input name="quantity" placeholder="e.g. 48 cartons" defaultValue="—" /></label><label className="field-label">Severity<select name="severity" defaultValue="P2 HIGH"><option>P1 CRITICAL</option><option>P2 HIGH</option><option>P3 MEDIUM</option><option>P4 LOW</option></select></label></div>
          <label className="field-label">Route<input name="route" placeholder="Origin → Destination" required /></label>
          {formError && <p className="form-error">{formError}</p>}
          <div className="modal-footer"><span className="modal-footnote">Persisted to MySQL &amp; broadcasted via SignalR.</span><button className="button button-primary" type="submit"><Plus size={15} />Add Event</button></div>
        </form>
      </Modal>}
    </div>
  );
}
