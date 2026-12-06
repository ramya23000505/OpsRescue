import { ArrowLeft, ArrowRight, Check, Clock3, ExternalLink, FileCode2, ShieldCheck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PageHeading, StatusBadge } from '../components/UI';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';

interface ModuleContract {
  title: string;
  owner: string;
  purpose: string;
  outputs: string[];
}

const modules: Record<string, ModuleContract> = {
  'impact-analysis': { title: 'Impact Analysis', owner: 'Operations Intelligence · Team Module', purpose: 'Evaluate shipment, customer and financial exposure for an active operational incident.', outputs: ['Shipment exposure and cargo value at risk', 'Customer and downstream-order impact', 'Recovery priority signals'] },
  'sla-risk-analysis': { title: 'SLA Risk Analysis', owner: 'SLA Intelligence · Team Module', purpose: 'Surface delivery commitment risk and remaining buffer across the active incident.', outputs: ['Target SLA and remaining time buffer', 'Contractual breach risk', 'Priority-ranked risk indicators'] },
  'recovery-simulator': { title: 'Recovery Simulator', owner: 'Recovery Planning · Team Module', purpose: 'Compare candidate recovery actions before an operator initiates execution.', outputs: ['Alternative route and transfer scenarios', 'Estimated time-to-recovery', 'Operational trade-off summary'] },
  'policy-approvals': { title: 'Policy & Approvals', owner: 'Governance · Team Module', purpose: 'Apply governed intervention policies and route approval requests to authorized roles.', outputs: ['Role-aware policy checks', 'Approval request and decision status', 'Policy audit references'] },
  'recovery-execution': { title: 'Recovery Execution', owner: 'Intervention Operations · Team Module', purpose: 'Track active intervention tasks and execution milestones for a shipment recovery.', outputs: ['In-flight recovery tasks', 'Partner, vehicle and ETA updates', 'Execution state transitions'] },
  'accountability-trust-score': { title: 'Accountability & Trust Score', owner: 'Trust & Performance · Team Module', purpose: 'Present partner accountability signals and trusted execution history associated with an incident.', outputs: ['Partner response and resolution history', 'Evidence-backed trust indicators', 'Audit-ready accountability trail'] },
};

export function IntegrationPage() {
  const { slug = '' } = useParams();
  const { state, selectedIncidentId } = useApp();
  const { user } = useAuth();
  const module = modules[slug] ?? modules['impact-analysis'];
  const incident = state.incidents.find((record) => record.id === selectedIncidentId);
  const isRecoveryExecution = slug === 'recovery-execution';
  const canDispatch = user?.role === 'Admin' || user?.role === 'Operations Manager';
  const isImpactAnalysis = slug === 'impact-analysis';

  return (
    <div className="page-stack integration-page">
      <PageHeading
        eyebrow="TEAM MODULE / API CONTRACT"
        title={module.title}
        description={module.purpose}
        actions={<Link className="button button-secondary" to="/incidents"><ArrowLeft size={15} />Back to incidents</Link>}
      />
      <section className="integration-overview panel">
        <div className="integration-state-icon"><FileCode2 size={22} /></div>
        <div className="integration-main">
          <div className="eyebrow">INTEGRATION SUMMARY</div>
          <h2>{module.title} contract view</h2>
          <p>{module.owner}. This is a frontend handoff surface only; no owning teammate service is connected here.</p>
        </div>
        <div className="contract-state">
          <span className="contract-state-label">SERVICE STATUS</span>
          <span className="contract-reference">NOT CONNECTED · No endpoint configured</span>
        </div>
      </section>
      <div className="integration-detail-grid">
        <section className="panel integration-contract-card">
          <div className="dossier-card-heading">
            <div><div className="eyebrow">CONTRACT HANDOFF</div><h3>Incident context</h3></div>
            <ShieldCheck size={18} />
          </div>
          {incident ? (
            <>
              <div className="contract-detail-row"><span>INCIDENT</span><strong>{incident.id}</strong><StatusBadge status={incident.status} /></div>
              <div className="contract-detail-row"><span>SHIPMENT</span><strong>{incident.shipmentId}</strong></div>
              <div className="contract-detail-row"><span>SEVERITY</span><strong className="text-critical">{incident.severity}</strong></div>
              <div className="contract-detail-row"><span>ROUTE</span><strong>{incident.route}</strong></div>
              <Link to="/incidents" className="button button-secondary output-link">Open {incident.id} dossier<ExternalLink size={14} /></Link>
            </>
          ) : (
            <div className="empty-state">No incidents are available. Impact or execution data will not be requested until an incident exists.</div>
          )}
          <div className="contract-note"><Clock3 size={15} /><p>Summary only. The current frontend has no documented impact-graph or recovery-execution REST contract, so it does not fabricate live graph/execution results or dispatch actions.</p></div>
        </section>
        <section className="panel integration-outputs-card">
          <div className="dossier-card-heading">
            <div><div className="eyebrow">EXPECTED CONTRACT OUTPUT</div><h3>Operational handoff</h3></div>
            <span className="mini-count">{module.outputs.length} ITEMS</span>
          </div>
          <div className="output-list">{module.outputs.map((output) => <div className="output-item" key={output}><span className="output-check"><Check size={14} /></span><span>{output}</span><ArrowRight size={14} /></div>)}</div>
          {isImpactAnalysis && <div className="execution-access-note">Impact graph unavailable: no graph response is connected to this frontend, so there are no returned nodes or edges to display.</div>}
          {isRecoveryExecution && <div className="execution-access-note">{canDispatch ? 'Your role is authorized for dispatch, but no recovery execution endpoint is configured; dispatch is unavailable.' : user?.role === 'Operations User' ? 'Read-only execution view. Dispatch is reserved for Admin and Operations Manager.' : 'Recovery execution is restricted to internal operations roles.'}</div>}
          {incident && <Link to="/incidents" className="button button-secondary output-link">Open {incident.id} dossier<ExternalLink size={14} /></Link>}
        </section>
      </div>
    </div>
  );
}
