import { ArrowLeft, ArrowRight, Check, Clock3, ExternalLink, FileCode2, ShieldCheck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PageHeading, StatusBadge } from '../components/UI';
import { useApp } from '../context/AppContext';

const modules: Record<string, { title: string; owner: string; contract: string; purpose: string; outputs: string[] }> = {
  'impact-analysis': { title: 'Impact Analysis', owner: 'Operations Intelligence · Team Module', contract: 'INC-1001', purpose: 'Evaluate shipment, customer and financial exposure for an active operational incident.', outputs: ['Shipment exposure and cargo value at risk', 'Customer and downstream-order impact', 'Recovery priority signals'] },
  'sla-risk-analysis': { title: 'SLA Risk Analysis', owner: 'SLA Intelligence · Team Module', contract: 'INC-1001', purpose: 'Surface delivery commitment risk and remaining buffer across the active incident.', outputs: ['Target SLA and remaining time buffer', 'Contractual breach risk', 'Priority-ranked risk indicators'] },
  'recovery-simulator': { title: 'Recovery Simulator', owner: 'Recovery Planning · Team Module', contract: 'INC-1001', purpose: 'Compare candidate recovery actions before an operator initiates execution.', outputs: ['Alternative route and transfer scenarios', 'Estimated time-to-recovery', 'Operational trade-off summary'] },
  'policy-approvals': { title: 'Policy & Approvals', owner: 'Governance · Team Module', contract: 'INC-1001', purpose: 'Apply governed intervention policies and route approval requests to authorized roles.', outputs: ['Role-aware policy checks', 'Approval request and decision status', 'Policy audit references'] },
  'recovery-execution': { title: 'Recovery Execution', owner: 'Intervention Operations · Team Module', contract: 'INC-1001', purpose: 'Track active intervention tasks and execution milestones for a shipment recovery.', outputs: ['In-flight recovery tasks', 'Partner, vehicle and ETA updates', 'Execution state transitions'] },
  'accountability-trust-score': { title: 'Accountability & Trust Score', owner: 'Trust & Performance · Team Module', contract: 'INC-1001', purpose: 'Present partner accountability signals and trusted execution history associated with an incident.', outputs: ['Partner response and resolution history', 'Evidence-backed trust indicators', 'Audit-ready accountability trail'] },
};

export function IntegrationPage() {
  const { slug = '' } = useParams();
  const { state } = useApp();
  const module = modules[slug] ?? modules['impact-analysis'];
  const incident = state.incidents.find((record) => record.id === 'INC-1001');
  return (
    <div className="page-stack integration-page">
      <PageHeading eyebrow="TEAM MODULE / API CONTRACT" title={module.title} description={module.purpose} actions={<Link className="button button-secondary" to="/incidents"><ArrowLeft size={15} />Back to incidents</Link>} />
      <section className="integration-overview panel">
        <div className="integration-state-icon"><FileCode2 size={22} /></div>
        <div className="integration-main"><div className="eyebrow">INTEGRATION SUMMARY</div><h2>{module.title} contract view</h2><p>{module.owner}. This frontend placeholder presents the handoff surface for the teammate-owned module without claiming its service is connected.</p></div>
        <div className="contract-state"><span className="contract-state-label">API CONTRACT</span><span className="contract-ok"><Check size={14} />STATUS AVAILABLE</span><span className="contract-reference">Reference: {module.contract}</span></div>
      </section>
      <div className="integration-detail-grid">
        <section className="panel integration-contract-card"><div className="dossier-card-heading"><div><div className="eyebrow">CONTRACT HANDOFF</div><h3>Incident context</h3></div><ShieldCheck size={18} /></div><div className="contract-detail-row"><span>INCIDENT</span><strong>{incident?.id ?? module.contract}</strong><StatusBadge status={incident?.status ?? 'Active Triage'} /></div><div className="contract-detail-row"><span>SHIPMENT</span><strong>{incident?.shipmentId ?? 'SHP-1042'}</strong></div><div className="contract-detail-row"><span>SEVERITY</span><strong className="text-critical">{incident?.severity ?? 'P1 CRITICAL'}</strong></div><div className="contract-detail-row"><span>ROUTE</span><strong>{incident?.route ?? 'Chennai → Bengaluru NH-48 KM 142.4'}</strong></div><div className="contract-note"><Clock3 size={15} /><p>Frontend contract summary only. Module service status should be confirmed by the owning teammate API.</p></div></section>
        <section className="panel integration-outputs-card"><div className="dossier-card-heading"><div><div className="eyebrow">EXPECTED CONTRACT OUTPUT</div><h3>Operational handoff</h3></div><span className="mini-count">{module.outputs.length} ITEMS</span></div><div className="output-list">{module.outputs.map((output) => <div className="output-item" key={output}><span className="output-check"><Check size={14} /></span><span>{output}</span><ArrowRight size={14} /></div>)}</div><Link to="/incidents" className="button button-secondary output-link">Open INC-1001 dossier<ExternalLink size={14} /></Link></section>
      </div>
    </div>
  );
}
