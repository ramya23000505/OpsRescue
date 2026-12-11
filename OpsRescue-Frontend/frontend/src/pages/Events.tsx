import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, Clock3, Plus, Radio, RefreshCw, ShieldAlert, Siren, SlidersHorizontal, Zap } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { KpiCard, Modal, PageHeading, SeverityBadge, StatusBadge } from '../components/UI';
import { FilterBar, type FilterChip } from '../components/FilterBar';
import { useApp } from '../context/AppContext';
import type { DetectionRule, EventRecord, Severity } from '../types';
import { formatIstTime } from '../utils/time';
import { apiCreateDetectionRule, apiGetDetectionRules, apiToggleDetectionRule, apiUpdateDetectionRule, SIGNALR_REFRESH_EVENT } from '../services/api';

export function Events() {
  const { state, globalSearch, setGlobalSearch, selectedEventId, setSelectedEventId, createEvent, triageEvent, escalateEvent, refresh } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [showRules, setShowRules] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All severities');
  const [statusFilter, setStatusFilter] = useState('All Statuses');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [activeRulesOnly, setActiveRulesOnly] = useState(false);
  const [rules, setRules] = useState<DetectionRule[]>([]);
  const [rulesLoaded, setRulesLoaded] = useState(false);
  const [editingRule, setEditingRule] = useState<string | null>(null);
  const [newRule, setNewRule] = useState({ ruleCode: '', name: '', description: '', scope: 'Global Multimodal', thresholdLabel: '', keywordsCsv: '', defaultSeverity: 'P2 HIGH', isActive: true });
  const [refreshing, setRefreshing] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const requestedId = searchParams.get('eventId');
    if (requestedId && state.events.some((event) => event.id === requestedId)) setSelectedEventId(requestedId);
  }, [searchParams, state.events, setSelectedEventId]);

  const selectedEvent = state.events.find((event) => event.id === selectedEventId) ?? state.events[0];
  const totalEventCount = state.events.length;
  const anomalyCount = state.events.filter((e) => e.status !== 'Escalated').length;
  const criticalExceptionCount = state.events.filter((event) => event.severity.toUpperCase().includes('P1') || event.severity.toUpperCase().includes('CRITICAL')).length;
  const pendingTriageCount = state.events.filter((event) => ['Pending Triage', 'Active Triage'].includes(event.status)).length;
  const activeRuleCount = rules.filter((rule) => rule.isActive).length;
  const ruleSummary = !rulesLoaded
    ? 'Rule status unavailable.'
    : rules.length === 0
      ? 'No detection rules configured.'
      : `${activeRuleCount} of ${rules.length} detection rules active.`;

  useEffect(() => {
    void apiGetDetectionRules().then((loadedRules) => {
      setRules(loadedRules);
      setRulesLoaded(true);
    }).catch(() => {
      setRules([]);
      setRulesLoaded(false);
    });
  }, []);

  useEffect(() => {
    const onRuleUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ eventName?: string }>).detail;
      if (detail?.eventName === 'DetectionRulesUpdated') {
        void apiGetDetectionRules().then((loadedRules) => {
          setRules(loadedRules);
          setRulesLoaded(true);
        }).catch(() => undefined);
      }
    };
    window.addEventListener(SIGNALR_REFRESH_EVENT, onRuleUpdate);
    return () => window.removeEventListener(SIGNALR_REFRESH_EVENT, onRuleUpdate);
  }, []);

  const filtered = useMemo(() => state.events.filter((event) => {
    const query = `${globalSearch} ${search}`.trim().toLowerCase();
    const matchesSearch = !query || `${event.id} ${event.title} ${event.shipmentId} ${event.cargo} ${event.route} ${event.rule}`.toLowerCase().includes(query);
    const matchesSeverity = severityFilter === 'All severities' || event.severity.toLowerCase() === severityFilter.toLowerCase();
    const matchesStatus = statusFilter === 'All Statuses' || event.status.toLowerCase() === statusFilter.toLowerCase();
    const activeCodes = new Set(rules.filter((rule) => rule.isActive).map((rule) => rule.ruleCode));
    const matchesActiveRules = !activeRulesOnly || activeCodes.has(event.rule);
    return matchesSearch && matchesSeverity && matchesStatus && matchesActiveRules;
  }).sort((a, b) => {
    const parseEventNumber = (id: string) => {
      const suffix = id.replace(/^EVT-/i, '').trim();
      const decimal = Number.parseInt(suffix, 10);
      return Number.isNaN(decimal) ? (Number.parseInt(suffix, 16) || 0) : decimal;
    };
    const difference = parseEventNumber(b.id) - parseEventNumber(a.id);
    return sortOrder === 'desc' ? difference : -difference;
  }), [state.events, globalSearch, search, severityFilter, statusFilter, sortOrder, activeRulesOnly, rules]);

  const filtersActive = Boolean(globalSearch.trim() || search.trim()) || severityFilter !== 'All severities' || statusFilter !== 'All Statuses' || sortOrder !== 'desc' || activeRulesOnly;
  const resetFilters = () => {
    setGlobalSearch('');
    setSearch('');
    setSeverityFilter('All severities');
    setStatusFilter('All Statuses');
    setSortOrder('desc');
    setActiveRulesOnly(false);
  };
  const filterChips: FilterChip[] = [];
  if (globalSearch.trim()) filterChips.push({ id: 'global-search', label: `Global search: ${globalSearch.trim()}`, onRemove: () => setGlobalSearch('') });
  if (search.trim()) filterChips.push({ id: 'search', label: `Search: ${search.trim()}`, onRemove: () => setSearch('') });
  if (severityFilter !== 'All severities') filterChips.push({ id: 'severity', label: `Severity: ${severityFilter}`, onRemove: () => setSeverityFilter('All severities') });
  if (statusFilter !== 'All Statuses') filterChips.push({ id: 'status', label: `Status: ${statusFilter}`, onRemove: () => setStatusFilter('All Statuses') });
  if (sortOrder !== 'desc') filterChips.push({ id: 'sort', label: 'Oldest first', onRemove: () => setSortOrder('desc') });
  if (activeRulesOnly) filterChips.push({ id: 'active-rules', label: 'Active rules only', onRemove: () => setActiveRulesOnly(false) });

  const submitManualEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const shipmentId = String(form.get('shipmentId') ?? '').trim();
    const route = String(form.get('route') ?? '').trim();
    if (!title || !shipmentId || !route) { setFormError('Complete all required fields.'); return; }
    const newEvent: EventRecord = {
      id: `EVT-${String(Date.now()).slice(-4)}`,
      time: formatIstTime(new Date()), timestamp: new Date().toISOString(),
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
    if (incidentId) navigate(`/incidents?incidentId=${encodeURIComponent(incidentId)}`);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const togglePersistentRule = async (rule: DetectionRule) => {
    try {
      const updated = await apiToggleDetectionRule(rule.ruleCode);
      setRules((current) => current.map((item) => item.ruleCode === updated.ruleCode ? updated : item));
    } catch { /* surfaced by the next refresh/API status */ }
  };

  const saveRule = async (event: FormEvent<HTMLFormElement>, rule: DetectionRule) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const updated = await apiUpdateDetectionRule(rule.ruleCode, {
        thresholdLabel: String(form.get('thresholdLabel') ?? '').trim(),
        keywordsCsv: String(form.get('keywordsCsv') ?? '').trim(),
        defaultSeverity: String(form.get('defaultSeverity') ?? 'P2 HIGH'),
      });
      setRules((current) => current.map((item) => item.ruleCode === updated.ruleCode ? updated : item));
      setEditingRule(null);
    } catch { /* retain the editor for correction */ }
  };

  const createGlobalRule = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const created = await apiCreateDetectionRule(newRule);
      setRules((current) => [...current, created].sort((a, b) => a.ruleCode.localeCompare(b.ruleCode)));
      setNewRule({ ruleCode: '', name: '', description: '', scope: 'Global Multimodal', thresholdLabel: '', keywordsCsv: '', defaultSeverity: 'P2 HIGH', isActive: true });
    } catch { /* retain form for correction */ }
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
          <div><div className="panel-title-row"><h2>Active Exception Queue</h2><span className="live-tag"><span />LIVE FEED</span></div><p>Latest events ranked by urgency and SLA impact{rulesLoaded && rules.length > 0 ? ` · ${ruleSummary}` : ''}</p></div>
          <div className="queue-controls"><span className="event-feed-status"><span className="connection-dot" />STREAM ACTIVE</span><button className="icon-button panel-refresh" aria-label="Refresh event feed" onClick={() => void handleRefresh()}><RefreshCw size={15} className={refreshing ? 'spin' : ''} /></button></div>
        </div>
        <FilterBar
          queueLabel="events"
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Search event ID, title, shipment, cargo, route, or rule"
          severity={severityFilter}
          onSeverityChange={setSeverityFilter}
          severityOptions={[{ value: 'All severities', label: 'All severities' }, { value: 'P1 CRITICAL', label: 'P1 Critical' }, { value: 'P2 HIGH', label: 'P2 High' }, { value: 'P3 MEDIUM', label: 'P3 Medium' }, { value: 'P4 LOW', label: 'P4 Low' }]}
          status={statusFilter}
          onStatusChange={setStatusFilter}
          statusOptions={[{ value: 'All Statuses', label: 'All statuses' }, { value: 'Pending Triage', label: 'Pending triage' }, { value: 'Active Triage', label: 'Active triage' }, { value: 'Pending Approval', label: 'Pending approval' }, { value: 'Triaged', label: 'Triaged' }, { value: 'Escalated', label: 'Escalated' }]}
          sort={sortOrder}
          onSortChange={(value) => setSortOrder(value as 'desc' | 'asc')}
          sortOptions={[{ value: 'desc', label: 'Newest first' }, { value: 'asc', label: 'Oldest first' }]}
          toggle={{ label: 'Active rules only', checked: activeRulesOnly, onChange: setActiveRulesOnly }}
          countLabel={`Showing ${filtered.length} of ${state.events.length} events`}
          resetDisabled={!filtersActive}
          onReset={resetFilters}
          chips={filterChips}
        />
        <div className="table-scroll">
          <table className="data-table events-table">
            <thead><tr><th>EVENT / TIME</th><th>SHIPMENT / CARGO</th><th>ROUTE</th><th>SEVERITY</th><th>STATUS</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {filtered.map((event) => <tr key={event.id} className={selectedEvent?.id === event.id ? 'selected-row' : ''} onClick={() => setSelectedEventId(event.id)}>
                <td><div className="table-main">{event.id}<span className="table-subline">{event.timestamp ? formatIstTime(event.timestamp) : event.time} · {event.title} · {event.rule}</span></div></td>
                <td><div className="table-main">{event.shipmentId}<span className="table-subline">{event.cargo} · {event.quantity}</span></div></td>
                <td><span className="route-cell">{event.route}</span></td>
                <td><SeverityBadge severity={event.severity} /></td>
                <td><StatusBadge status={event.status} /></td>
                <td><div className="table-action-stack">{event.incidentId && event.status === 'Escalated' && <button className="text-button" onClick={(clickEvent) => { clickEvent.stopPropagation(); navigate(`/incidents?incidentId=${encodeURIComponent(event.incidentId!)}`); }}>View {event.incidentId} →</button>}<button className={`button button-small ${event.status === 'Triaged' ? 'button-tertiary' : 'button-secondary'}`} onClick={(clickEvent) => { clickEvent.stopPropagation(); void triageEvent(event.id); }}>{event.status === 'Triaged' ? 'Triaged' : 'Triage Event'}<ArrowRight size={13} /></button></div></td>
              </tr>)}
              {filtered.length === 0 && <tr><td colSpan={6} className="empty-state"><div className="queue-empty-state"><span>{state.events.length === 0 ? 'No events are available yet.' : 'No events match the current filters.'}</span>{filtersActive && <button type="button" className="filter-empty-action" onClick={resetFilters}>Clear filters</button>}</div></td></tr>}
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

      {showRules && <Modal title="Configure Detection Rules" description={`Manage global logistics rules. ${ruleSummary}`} onClose={() => setShowRules(false)}>
        <div className="rule-list">{rules.map((rule) => <div className="rule-row" key={rule.ruleCode}>
          <div className="rule-row-copy"><strong>{rule.ruleCode} · {rule.name}</strong><span className="mini-count">{rule.scope}</span><p>{rule.description}</p><small>{rule.thresholdLabel} · {state.events.filter((event) => event.rule === rule.ruleCode).length} matching events</small>
            {editingRule === rule.ruleCode && <form className="form-stack rule-edit-form" onSubmit={(event) => void saveRule(event, rule)}><label className="field-label">Threshold<input name="thresholdLabel" defaultValue={rule.thresholdLabel} /></label><label className="field-label">Global keywords<input name="keywordsCsv" defaultValue={rule.keywordsCsv} /></label><label className="field-label">Default severity<select name="defaultSeverity" defaultValue={rule.defaultSeverity}><option>P1 CRITICAL</option><option>P2 HIGH</option><option>P3 MEDIUM</option><option>P4 LOW</option></select></label><div><button className="button button-primary button-small" type="submit">Save rule</button><button className="text-button" type="button" onClick={() => setEditingRule(null)}>Cancel</button></div></form>}
          </div><div className="rule-row-actions"><button className="text-button" type="button" onClick={() => setEditingRule(editingRule === rule.ruleCode ? null : rule.ruleCode)}>Edit</button><button type="button" role="switch" aria-checked={rule.isActive} aria-label={`Toggle ${rule.ruleCode}`} className={`toggle-switch ${rule.isActive ? 'toggle-on' : ''}`} onClick={() => void togglePersistentRule(rule)}><span /></button></div>
        </div>)}</div>
        <form className="form-stack rule-create-form" onSubmit={(event) => void createGlobalRule(event)}><strong>+ New Global Rule</strong><div className="form-two-col"><label className="field-label">Rule code<input value={newRule.ruleCode} onChange={(event) => setNewRule({ ...newRule, ruleCode: event.target.value })} placeholder="MAR-10" required /></label><label className="field-label">Name<input value={newRule.name} onChange={(event) => setNewRule({ ...newRule, name: event.target.value })} placeholder="Maritime Canal Delay" required /></label></div><label className="field-label">Description<input value={newRule.description} onChange={(event) => setNewRule({ ...newRule, description: event.target.value })} required /></label><div className="form-two-col"><label className="field-label">Scope<input value={newRule.scope} onChange={(event) => setNewRule({ ...newRule, scope: event.target.value })} required /></label><label className="field-label">Threshold<input value={newRule.thresholdLabel} onChange={(event) => setNewRule({ ...newRule, thresholdLabel: event.target.value })} required /></label></div><label className="field-label">Keywords<input value={newRule.keywordsCsv} onChange={(event) => setNewRule({ ...newRule, keywordsCsv: event.target.value })} placeholder="canal, vessel, berth, maritime" required /></label><div className="form-two-col"><label className="field-label">Severity<select value={newRule.defaultSeverity} onChange={(event) => setNewRule({ ...newRule, defaultSeverity: event.target.value })}><option>P1 CRITICAL</option><option>P2 HIGH</option><option>P3 MEDIUM</option><option>P4 LOW</option></select></label><button className="button button-secondary" type="submit">Create rule</button></div></form>
        <div className="modal-footer"><span className="modal-footnote">Rules are persisted in MySQL and broadcast over SignalR.</span><button className="button button-primary" onClick={() => setShowRules(false)}>Done</button></div>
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
