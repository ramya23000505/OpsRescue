import { useEffect, useState, type FormEvent } from 'react';
import {
    Activity,
    AlertTriangle,
    ArrowLeft,
    Check,
    ClipboardList,
    PackageCheck,
    RefreshCw,
    ShieldCheck,
    Truck,
    Workflow,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { KpiCard, PageHeading, SeverityBadge, StatusBadge } from '../components/UI';
import { useApp } from '../context/AppContext';
import {
    ApiError,
    apiDispatchExecution,
    apiEvaluatePolicy,
    apiGetExecutionStatus,
    apiGetImpactAnalysis,
    apiGetPolicyMatrix,
    apiGetSimulation,
    apiGetSlaRisk,
    apiGetTrustScore,
    apiGetTrustScoreSummary,
} from '../services/api';

const moduleMeta: Record<string, { title: string; eyebrow: string; purpose: string }> = {
    'impact-analysis': {
        title: 'Impact Analysis',
        eyebrow: 'MODULE 02 / CAUSAL BLAST RADIUS',
        purpose: 'Evaluate shipment, customer, and financial exposure from live MySQL impact graphs.',
    },
    'sla-risk-analysis': {
        title: 'SLA Risk Analysis',
        eyebrow: 'MODULE 03 / SLA RISK ENGINE',
        purpose: 'Surface quantitative breach probability, delay projection, and risk contributors.',
    },
    'recovery-simulator': {
        title: 'Recovery Simulator',
        eyebrow: 'MODULE 04 / RECOVERY PLANNING',
        purpose: 'Compare candidate recovery interventions side-by-side on cost, time, and SLA outcome.',
    },
    'policy-approvals': {
        title: 'Policy & Approvals',
        eyebrow: 'MODULE 05 / GOVERNANCE ENGINE',
        purpose: 'Evaluate cost thresholds, consignee protection rules, and required approval tiers.',
    },
    'recovery-execution': {
        title: 'Recovery Execution',
        eyebrow: 'MODULE 06 / INTERVENTION DISPATCH',
        purpose: 'Track active recovery dispatches and trigger governed fleet interventions.',
    },
    'accountability-trust-score': {
        title: 'Accountability & Trust Score',
        eyebrow: 'MODULE 09 / TRUST & PRECISION',
        purpose: 'Compare predicted vs. actual recovery times and audit platform prediction precision.',
    },
};

function statusValue(...values: unknown[]): string {
    const value = values.find(
        (candidate): candidate is string =>
            typeof candidate === 'string' && candidate.trim().length > 0,
    );
    return value?.trim() || 'UNKNOWN';
}

export function IntegrationPage() {
    const { slug = 'impact-analysis' } = useParams();
    const { state, selectedIncidentId, setSelectedIncidentId, refresh } = useApp();
    const meta = moduleMeta[slug] ?? moduleMeta['impact-analysis'];

    const activeIncidentId = state.incidents.some((i) => i.id === selectedIncidentId)
        ? selectedIncidentId
        : (state.incidents[0]?.id ?? '');

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [data, setData] = useState<any>(null);
    const [matrix, setMatrix] = useState<any[]>([]);
    const [trustSummary, setTrustSummary] = useState<any>(null);
    const [strategies, setStrategies] = useState<any[]>([]);
    const [selectedStrategyId, setSelectedStrategyId] = useState('');
    const [policyResult, setPolicyResult] = useState<any>(null);
    const [dispatchPartner, setDispatchPartner] = useState('');
    const [dispatchVehicle, setDispatchVehicle] = useState('');
    const [dispatchNotes, setDispatchNotes] = useState('');
    const [dispatchFeedback, setDispatchFeedback] = useState('');
    const [dispatchError, setDispatchError] = useState('');
    const [dispatching, setDispatching] = useState(false);
    const [reloadTick, setReloadTick] = useState(0);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError('');
        setDispatchFeedback('');
        setDispatchError('');

        if (!activeIncidentId) {
            setData(null);
            setError('No incidents are available from the API for this module.');
            setLoading(false);
            return () => { active = false; };
        }

        const load = async () => {
            try {
                if (slug === 'impact-analysis') {
                    const res = await apiGetImpactAnalysis(activeIncidentId);
                    if (active) setData(res);
                } else if (slug === 'sla-risk-analysis') {
                    const res = await apiGetSlaRisk(activeIncidentId);
                    if (active) setData(res);
                } else if (slug === 'recovery-simulator') {
                    const res = await apiGetSimulation(activeIncidentId);
                    if (active) setData(res);
                } else if (slug === 'policy-approvals') {
                    const [mat, sim] = await Promise.all([
                        apiGetPolicyMatrix(),
                        apiGetSimulation(activeIncidentId),
                    ]);
                    const strats: any[] = sim?.strategies ?? [];
                    const defaultStrat =
                        strats.find((s) => s.isRecommended)?.strategyId ??
                        strats[0]?.strategyId ??
                        '';
                    if (active) {
                        setMatrix(mat);
                        setStrategies(strats);
                        setSelectedStrategyId(defaultStrat);
                        setData(sim);
                    }
                    if (defaultStrat) {
                        const evalRes = await apiEvaluatePolicy(activeIncidentId, defaultStrat);
                        if (active) setPolicyResult(evalRes);
                    }
                } else if (slug === 'recovery-execution') {
                    const [execRes, sim] = await Promise.all([
                        apiGetExecutionStatus(activeIncidentId),
                        apiGetSimulation(activeIncidentId),
                    ]);
                    const strats: any[] = sim?.strategies ?? [];
                    const defaultStrat =
                        strats.find((s) => s.isRecommended)?.strategyId ??
                        strats[0]?.strategyId ??
                        '';
                    if (active) {
                        setData(execRes);
                        setStrategies(strats);
                        setSelectedStrategyId(defaultStrat);
                    }
                } else if (slug === 'accountability-trust-score') {
                    const [sumRes, incRes] = await Promise.all([
                        apiGetTrustScoreSummary(),
                        apiGetTrustScore(activeIncidentId),
                    ]);
                    if (active) {
                        setTrustSummary(sumRes);
                        setData(incRes);
                    }
                }
            } catch (err) {
                if (!active) return;
                setError(
                    err instanceof ApiError || err instanceof Error
                        ? err.message
                        : 'Unable to load module data.',
                );
                setData(null);
            } finally {
                if (active) setLoading(false);
            }
        };

        void load();
        return () => {
            active = false;
        };
    }, [slug, activeIncidentId, reloadTick]);

    const handleEvaluateStrategy = async (strategyId: string) => {
        setSelectedStrategyId(strategyId);
        setError('');
        try {
            const res = await apiEvaluatePolicy(activeIncidentId, strategyId);
            setPolicyResult(res);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Policy evaluation failed.');
        }
    };

    const handleDispatch = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setDispatching(true);
        setDispatchFeedback('');
        setDispatchError('');
        try {
            const res = await apiDispatchExecution({
                incidentId: activeIncidentId,
                strategyId: selectedStrategyId,
                assignedPartner: dispatchPartner,
                vehicleId: dispatchVehicle,
                actionNotes: dispatchNotes || undefined,
            });
            setDispatchFeedback(`${res.message} (${res.executionId} · ${res.approvalTier})`);
            await refresh();
            setReloadTick((t) => t + 1);
        } catch (err) {
            setDispatchError(err instanceof Error ? err.message : 'Dispatch failed.');
        } finally {
            setDispatching(false);
        }
    };

    return (
        <div className= "page-stack integration-page" >
        <PageHeading
        eyebrow={ meta.eyebrow }
    title = { meta.title }
    description = { meta.purpose }
    actions = {
          <>
        <select
              className="control-select"
    aria-label="Select incident"
    value = { activeIncidentId }
    onChange = {(e) => setSelectedIncidentId(e.target.value)
}
            >
{
    state.incidents.map((inc) => (
        <option key= { inc.id } value = { inc.id } >
        { inc.id } · { inc.shipmentId }
    </option>
    ))
}
    </select>
    < button
className = "button button-secondary"
type = "button"
onClick = {() => setReloadTick((t) => t + 1)}
            >
    <RefreshCw size={ 15 } className = { loading? 'spin': '' } /> Refresh
        </button>
        <Link className = "button button-secondary" to = "/incidents" >
            <ArrowLeft size={ 15 } /> Back to incidents
                </Link>
                </>
        }
      />

{
    error && (
        <div className="role-dashboard-error" role = "alert" >
            <strong>Module Data Notice </strong>
                <span > { error } </span>
                </div>
      )
}

{
    loading && (
        <div className="panel" style = {{ padding: 20 }
}>
    Loading live { meta.title } data for { activeIncidentId }…
</div>
      )}

{/* MODULE 02: IMPACT ANALYSIS */ }
{
    !loading && slug === 'impact-analysis' && data && (
        <>
        <section className="kpi-grid" >
            <KpiCard
              label="TOTAL BLAST RADIUS"
    value = { String(data.totalBlastRadius ?? 0).padStart(2, '0') }
    detail = {`${data.blastRadiusBreakdown?.shipments ?? 0} shipments · ${data.blastRadiusBreakdown?.purchaseOrders ?? 0} POs`
}
icon = { Activity }
tone = "blue"
    />
    <KpiCard
              label="REVENUE AT RISK"
value = { data.revenueRiskFormatted ?? '—' }
detail = "Cargo + Liquidated Penalty"
icon = { AlertTriangle }
tone = "red"
    />
    <KpiCard
              label="AFFECTED ACCOUNTS"
value = { String(data.affectedCustomerAccounts ?? 0).padStart(2, '0') }
detail = { data.customerImpactSummary ?? '' }
icon = { ClipboardList }
tone = "yellow"
    />
    <KpiCard
              label="SLA BUFFER"
value = { data.remainingSlaBufferFormatted ?? '—' }
detail = { data.propagationModel ?? 'Active Causal Graph' }
icon = { ShieldCheck }
tone = "green"
    />
    </section>

    <section className = "panel incident-queue-panel" >
        <div className="panel-heading queue-heading" >
            <div>
            <div className="panel-title-row" >
                <h2>Exposure Dossier({ data.incidentId }) </h2>
                    <SeverityBadge severity = { data.severity } />
                        </div>
                        <p > { data.rootCause } </p>
                        </div>
                        </div>
                        <div className = "table-scroll" >
                            <table className="data-table" >
                                <thead>
                                <tr>
                                <th>CONSIGNEE </th>
                                <th > TIER / RISK </th>
                                <th > PO REF </th>
                                    <th > VALUE AT RISK </th>
                                        <th > BUFFER </th>
                                        <th > IMPACT </th>
                                        </tr>
                                        </thead>
                                        <tbody>
{
    (data.exposureDossier ?? []).map((item: any) => (
        <tr key= { item.entityId + item.poReference } >
        <td>
        <div className="table-main" >
        { item.entityName }
    <span className = "table-subline" >
    { item.location } · { item.assignedCarrier }
    </span>
    </div>
    </td>
    <td >
    <div className="table-main" >
    { item.tier }
    <span className = "table-subline" > { item.riskLevel } </span>
    </div>
    </td>
    <td > { item.poReference } </td>
    <td >
    <strong>{ item.valueAtRiskFormatted } </strong>
    <div className = "table-subline" > { item.slaPenaltyRate } </div>
    </td>
    <td > { item.bufferRemainingFormatted } </td>
    <td > { item.clinicalOrBusinessImpact } </td>
    </tr>
    ))
}
</tbody>
    </table>
    </div>
    </section>

    <section className = "panel" style = {{ padding: 16 }}>
        <div className="dossier-card-heading" >
            <div>
            <div className="eyebrow" > CAUSAL PROPAGATION GRAPH </div>
                <h3 > Nodes &amp; Impact Edges </h3>
                    </div>
                    <span className = "mini-count" >
                        {(data.graphNodes ?? []).length} NODES · { (data.graphEdges ?? []).length } EDGES
                            </span>
                            </div>
                            <div className = "table-scroll" >
                                <table className="data-table" >
                                    <thead>
                                    <tr>
                                    <th>NODE </th>
                                    <th > TYPE / TIER </th>
                                    <th > STATUS </th>
                                    <th > SUBTITLE </th>
                                    </tr>
                                    </thead>
                                    <tbody>
{
    (data.graphNodes ?? []).map((n: any) => (
        <tr key= { n.id } >
        <td>
        <strong>{ n.label } </strong> ({n.id})
        </td>
        <td>
                        { n.nodeType } · Tier { n.tierLevel }
    </td>
    <td >
    <StatusBadge status={ statusValue(n.status, n.Status)
} />
    </td>
                        <td > { n.subtitle } </td>
    </tr>
                  ))}
</tbody>
    </table>
    </div>
    <div className = "table-scroll" style = {{ marginTop: 12 }}>
        <table className="data-table">
            <thead>
                <tr><th>FROM</th><th>RELATIONSHIP</th><th>TO</th><th>LABEL</th><th>SEVERITY</th></tr>
            </thead>
            <tbody>
                {(data.graphEdges ?? []).map((edge: any, index: number) => (
                    <tr key={`${edge.from}-${edge.to}-${edge.relationship}-${index}`}>
                        <td>{edge.from ?? '—'}</td>
                        <td>{edge.relationship ?? '—'}</td>
                        <td>{edge.to ?? '—'}</td>
                        <td>{edge.label ?? '—'}</td>
                        <td><StatusBadge status={statusValue(edge.severity)} /></td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
    </section>
    </>
      )}

{/* MODULE 03: SLA RISK ANALYSIS */ }
{
    !loading && slug === 'sla-risk-analysis' && data && (
        <>
        <section className="kpi-grid" >
            <KpiCard
              label="BREACH PROBABILITY"
    value = { data.breachProbabilityFormatted ?? '—' }
    detail = {`${data.riskTier} (${data.riskBaselineDelta})`
}
icon = { AlertTriangle }
tone = "red"
    />
    <KpiCard
              label="TIME TO BREACH"
value = { data.timeToSlaBreachFormatted ?? '—' }
detail = {`Hard cutoff: ${data.hardBreachThresholdTime}`}
icon = { Activity }
tone = "yellow"
    />
    <KpiCard
              label="PROJECTED DELAY"
value = { data.projectedDelay ?? '—' }
detail = {`Committed SLA: ${data.committedSlaWindow}`}
icon = { Truck }
tone = "blue"
    />
    <KpiCard
              label="FINANCIAL EXPOSURE"
value = { data.financialExposureFormatted ?? '—' }
detail = { data.financialExposureType ?? '' }
icon = { ShieldCheck }
tone = "green"
    />
    </section>

    <div className = "integration-detail-grid" >
        <section className="panel integration-contract-card" >
            <div className="dossier-card-heading" >
                <div>
                <div className="eyebrow" > SHIPMENT CONTEXT </div>
                    <h3>
{ data.shipmentId } · { data.route }
</h3>
    </div>
    <SeverityBadge severity = { data.severity } />
        </div>
        <div className = "contract-detail-row" >
            <span>CONSIGNEE </span>
            <strong > { data.shipmentContext?.consignee ?? '—' } </strong>
            </div>
            <div className = "contract-detail-row" >
                <span>MASTER SLA </span>
                    <strong > { data.shipmentContext?.masterSla ?? '—' } </strong>
                    </div>
                    <div className = "contract-detail-row" >
                        <span>CRITICALITY </span>
                        <strong > { data.shipmentContext?.criticality ?? '—' } </strong>
                        </div>
                        <div className = "contract-detail-row" >
                            <span>TEMPERATURE </span>
                            <strong > { data.shipmentContext?.temperatureStatus ?? '—' } </strong>
                            </div>
                            <div className = "contract-detail-row" >
                                <span>VEHICLE </span>
                                <strong > { data.shipmentContext?.assignedVehicle ?? '—' } </strong>
                                </div>
                                </section>

                                <section className = "panel integration-outputs-card" >
                                    <div className="dossier-card-heading" >
                                        <div>
                                        <div className="eyebrow" > CONTRIBUTING RISK FACTORS </div>
                                            <h3 > Breach Drivers </h3>
                                                </div>
                                                <span className = "mini-count" > {(data.contributingFactors ?? []).length} FACTORS </span>
                                                    </div>
                                                    <div className = "sla-bars" >
                                                        {(data.contributingFactors ?? []).map((f: any) => (
                                                            <div key= { f.factorName } style = {{ marginBottom: 10 }}>
                                                        <div className="sla-bar-row" >
                                                        <span>{ f.factorName } </span>
                                                        <div className = "sla-track" >
                                                        <i
                          className="sla-fill sla-red"
                          style = {{ width: `${f.contributionPercentage}%` }}
                        />
                                                            </div>
                                                            <strong > { f.contributionPercentage } % </strong>
                                                            </div>
                                                            <small style = {{ color: 'var(--muted)' }}>
                                                        { f.severityBadge } — { f.description }
                                                        </small>
                                                        </div>
                                                        ))}
</div>
    </section>
    </div>
    </>
      )}

{/* MODULE 04: RECOVERY SIMULATOR */ }
{
    !loading && slug === 'recovery-simulator' && data && (
        <>
        <section className="panel" style = {{ padding: 16 }
}>
    <div className="eyebrow" > OPTIMIZATION SUMMARY · { data.shipmentId } </div>
        <h2 style = {{ margin: '4px 0' }}> { data.optimizationEngineHeadline } </h2>
            <p style = {{ margin: '6px 0' }}> { data.recommendationSummary } </p>
                <div style = {{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 8 }}>
                    <strong>Recommended: { data.recommendedStrategyId } </strong>
                        <span > { data.tradeoffSummary?.netBenefitFormatted } </span>
                        <span style = {{ color: 'var(--muted)' }}>
                        { data.tradeoffSummary?.keyTradeoffFinding }
                            </span>
                            </div>
                            </section>

                            <section className = "panel incident-queue-panel" >
                                <div className="table-scroll" >
                                    <table className="data-table" >
                                        <thead>
                                        <tr>
                                        <th>STRATEGY </th>
                                        <th > PREDICTED DELIVERY </th>
                                            <th > EST.OUTLAY </th>
                                            <th > SLA SUCCESS </th>
                                                <th > TIER </th>
                                                <th > PROTOCOL </th>
                                                </tr>
                                                </thead>
                                                <tbody>
{
    (data.strategies ?? []).map((s: any) => (
        <tr key= { s.strategyId } className = { s.isRecommended ? 'selected-row' : '' } >
        <td>
        <div className="table-main" >
    { s.strategyId } · { s.title }
    <span className = "table-subline" >
    { s.categoryTag }
                            { s.recommendationBadge ? ` · ${s.recommendationBadge}` : '' }
        </span>
        </div>
        </td>
        <td>
                        { s.predictedDeliveryTime }
        <div className = "table-subline" > { s.deliveryMargin } </div>
        </td>
        <td >
        <strong>{ s.estimatedOutlayFormatted } </strong>
        <div className = "table-subline" > { s.outlayBreakdown } </div>
        </td>
        <td >
        <strong>{ s.slaSuccessProbabilityFormatted } </strong>
        <div className = "table-subline" > { s.liquidatedDamagesImpactFormatted } </div>
        </td>
        <td >
        <StatusBadge
                          status={
        statusValue(
            s.requiredApprovalTier,
        s.requiredApprovalLevel,
        s.required_approval_tier,
        s.RequiredApprovalTier,
                          )
}
                        />
    </td>
    <td>
{ s.operationalProtocol }
{
    s.governanceAlert ? (
        <div className= "table-subline" style = {{ color: '#da1e28' }
}>
{ s.governanceAlert }
    </div>
                        ) : null}
</td>
    </tr>
                  ))}
</tbody>
    </table>
    </div>
    </section>
    </>
      )}

{/* MODULE 05: POLICY & APPROVALS */ }
{
    !loading && slug === 'policy-approvals' && (
        <>
        {
            strategies.length > 0 && (
                <section className="panel" style = {{ padding: 16 }
}>
    <div className="dossier-card-heading" >
        <div>
        <div className="eyebrow" > POLICY EVALUATION </div>
            <h3 > Evaluate Strategy Governance </h3>
                </div>
                < select
className = "control-select"
value = { selectedStrategyId }
onChange = {(e) => void handleEvaluateStrategy(e.target.value)}
                >
{
    strategies.map((s) => (
        <option key= { s.strategyId } value = { s.strategyId } >
        { s.strategyId } · { s.title }({ s.estimatedOutlayFormatted })
    </option>
    ))
}
    </select>
    </div>
{
    policyResult && (
        <div style={ { marginTop: 12 } }>
            <div style={ { display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 12 } }>
                <StatusBadge
                      status={
        statusValue(
            policyResult.requiredApprovalTier,
            policyResult.requiredApprovalLevel,
            policyResult.required_approval_tier,
            policyResult.RequiredApprovalTier,
        )
    }
                    />
        <strong > { policyResult.governanceVerdict } </strong>
        <span > Cost: { policyResult.estimatedInterventionCostFormatted } </span>
            <span > Protected: { policyResult.protectedRevenueValueFormatted } </span>
                </div>
                <div className = "output-list" >
                    {(policyResult.appliedRules ?? []).map((rule: any) => (
                        <div className= "output-item" key = { rule.ruleCode } >
                        <span className="output-check" >
                    <Check size={ 14} />
                    </span>
                    <span >
                    <strong>
                    { rule.ruleCode }({ rule.ruleName }):
                        </strong>{' '}
                          { rule.impactOnApproval }
                        </span>
                        <span > { rule.passed ? 'PASS' : 'REVIEW' } </span>
                        </div>
                    ))
}
</div>
    <p style = {{ marginTop: 10, color: 'var(--muted)' }}>
        Next step: { policyResult.recommendedNextStep }
</p>
    </div>
              )}
</section>
          )}

<section className="panel incident-queue-panel" >
    <div className="panel-heading queue-heading" >
        <div>
        <h2>Operational Policy Approval Matrix </h2>
            <p > Unified cost thresholds and role authority </p>
                </div>
                </div>
                <div className = "table-scroll" >
                    <table className="data-table" >
                        <thead>
                        <tr>
                        <th>TIER </th>
                        <th > COST THRESHOLD </th>
                            <th > REQUIRED ROLE </th>
                                <th > DESCRIPTION </th>
                                </tr>
                                </thead>
                                <tbody>
{
    matrix.map((row) => (
        <tr key= { row.tier } >
        <td>
        <strong>{ row.tier } </strong>
        </td>
        <td > { row.costThreshold } </td>
        <td > { row.requiredRole } </td>
        <td > { row.description } </td>
        </tr>
    ))
}
</tbody>
    </table>
    </div>
    </section>
    </>
      )}

{/* MODULE 06: RECOVERY EXECUTION */ }
{
    !loading && slug === 'recovery-execution' && activeIncidentId && (
        <div className="integration-detail-grid" >
            <section className="panel integration-contract-card" >
                <div className="dossier-card-heading" >
                    <div>
                    <div className="eyebrow" > LATEST EXECUTION STATUS </div>
                        <h3 > { activeIncidentId } </h3>
                        </div>
                        <PackageCheck size = { 18} />
                            </div>
    {
        data ? (
            <>
            <div className= "contract-detail-row" >
            <span>EXECUTION ID </span>
                <strong > { data.executionId ?? '—' } </strong>
                <StatusBadge status = { statusValue(data.status, data.Status) } />
                    </div>
                    <div className = "contract-detail-row" >
                        <span>STRATEGY </span>
                        <strong>
        { data.strategyId } · { data.strategyName }
        </strong>
            </div>
            <div className = "contract-detail-row" >
                <span>PARTNER / VEHICLE </span>
                <strong>
        { data.assignedPartner } · { data.vehicleId }
        </strong>
            </div>
            <div className = "contract-detail-row" >
                <span>LOCATION </span>
                <strong > { data.currentLocation } </strong>
                </div>
                <div className = "contract-detail-row" >
                    <span>DISPATCHED / ETA </span>
                    <strong>
        { data.dispatchedAtFormatted } · ETA { data.estimatedRendezvousFormatted }
        </strong>
            </div>
            </>
            ) : (
            <p style= {{ color: 'var(--muted)' }
    }>
        No active recovery execution recorded yet for { activeIncidentId }.
              </p>
            )}
</section>

    <section className = "panel integration-outputs-card" >
        <div className="dossier-card-heading" >
            <div>
            <div className="eyebrow" > GOVERNED DISPATCH </div>
                <h3 > Execute Approved Strategy </h3>
                    </div>
                    <Workflow size = { 18} />
                        </div>
                        <form className = "form-stack" onSubmit = {(e) => void handleDispatch(e)}>
                            <label className="field-label" >
                                Recovery Strategy
                                    < select
className = "control-select"
value = { selectedStrategyId }
onChange = {(e) => setSelectedStrategyId(e.target.value)}
required
    >
    {
        strategies.length > 0 ? (
            strategies.map((s) => (
                <option key= { s.strategyId } value = { s.strategyId } >
                { s.strategyId } · { s.title }({ s.estimatedOutlayFormatted })
            </option>
            ))
                  ) : (
                <option value="" disabled>No strategies available</option>
            )}
</select>
    </label>
    <div className = "form-two-col" >
        <label className="field-label" >
            Assigned Partner
                < input
value = { dispatchPartner }
onChange = {(e) => setDispatchPartner(e.target.value)}
placeholder = "Partner name"
required
    />
    </label>
    <label className = "field-label" >
        Vehicle ID
            < input
value = { dispatchVehicle }
onChange = {(e) => setDispatchVehicle(e.target.value)}
placeholder = "Vehicle ID"
required
    />
    </label>
    </div>
    <label className = "field-label" >
        Action Notes
            < input
value = { dispatchNotes }
onChange = {(e) => setDispatchNotes(e.target.value)}
placeholder = "Optional dispatch instructions"
    />
    </label>
{
    dispatchFeedback && (
        <p style={ { color: '#198038', fontWeight: 600 } }> { dispatchFeedback } </p>
              )
}
{
    dispatchError && (
        <p className="form-error" role = "alert" >
        { dispatchError }
            </p>
              )
}
<button className="button button-primary" type = "submit" disabled = { dispatching || !activeIncidentId || !selectedStrategyId || strategies.length === 0 } >
{ dispatching? 'Dispatching…': 'Approve & Dispatch Execution' }
    </button>
    </form>
    </section>
    </div>
      )}

{/* MODULE 09: ACCOUNTABILITY & TRUST SCORE */ }
{
    !loading && slug === 'accountability-trust-score' && (
        <>
        <section className="kpi-grid" >
            <KpiCard
              label="PLATFORM TRUST SCORE"
    value = {`${trustSummary?.overallPlatformTrustScorePct ?? 0}%`
}
detail = { trustSummary?.overallAccuracyGrade ?? '—'}
icon = { ShieldCheck }
tone = "green"
    />
    <KpiCard
              label="EVALUATED RECOVERIES"
value = { String(trustSummary?.totalEvaluatedIncidents ?? 0).padStart(2, '0')}
detail = {`Avg variance: ${trustSummary?.averageVarianceMinutes ?? 0} mins`}
icon = { Activity }
tone = "blue"
    />
    <KpiCard
              label={ `${activeIncidentId} SCORE` }
value = { data? `${data.trustScorePct}%` : 'N/A'}
detail = { data?.predictionAccuracyGrade ?? 'Not evaluated yet'}
icon = { ClipboardList }
tone = "yellow"
    />
    <KpiCard
              label="PREDICTED VS ACTUAL"
value = {
    data? `${data.predictedRecoveryTimeMins}m vs ${data.actualRecoveryTimeMins}m` : '—'
              }
detail = { data?.varianceReason ?? 'No variance record'}
icon = { Truck }
tone = "red"
    />
    </section>

    <section className = "panel incident-queue-panel" >
        <div className="panel-heading queue-heading" >
            <div>
            <h2>Recent Accountability Evaluations </h2>
                <p > Historical prediction accuracy across resolved interventions </p>
                    </div>
                    </div>
                    <div className = "table-scroll" >
                        <table className="data-table" >
                            <thead>
                            <tr>
                            <th>INCIDENT </th>
                            <th > STRATEGY </th>
                            <th > PREDICTED </th>
                            <th > ACTUAL </th>
                            <th > TRUST SCORE </th>
                                <th > GRADE &amp; VARIANCE </th>
                                    </tr>
                                    </thead>
                                    <tbody>
{
    (trustSummary?.recentEvaluations ?? []).map((ev: any) => (
        <tr key= {`${ev.incidentId}-${ev.evaluatedAtFormatted}`}>
            <td>
            <strong>{ ev.incidentId } </strong>
            </td>
            <td > { ev.recoveryStrategyId } </td>
            <td > { ev.predictedRecoveryTimeMins } mins </td>
                <td > { ev.actualRecoveryTimeMins } mins </td>
                    <td >
                    <strong>{ ev.trustScorePct } % </strong>
                    </td>
                    <td >
                    <div className="table-main" >
                    { ev.predictionAccuracyGrade }
                        <span className = "table-subline" > { ev.varianceReason } </span>
                            </div>
                            </td>
                            </tr>
                  ))}
</tbody>
    </table>
    </div>
    </section>
    </>
      )}
</div>
  );
}
