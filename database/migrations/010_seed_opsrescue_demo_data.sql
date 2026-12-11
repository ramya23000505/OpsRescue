-- OpsRescue cohesive demo data for an already-selected MySQL schema (for example Raff Cloud defaultdb).
-- This migration intentionally does not CREATE DATABASE or USE a schema.
-- It is safe to run repeatedly: stable business identifiers are checked before inserts.
SET NAMES utf8mb4;

-- A non-secret, approved demo delivery-partner account for populated fleet views.
INSERT INTO users (firstname, lastname, username, email, phone_number, password, role, approval_status, created_at)
SELECT 'Arun', 'Fleet', 'demo.fleet', 'demo.fleet@opsrescue.com', '+910000000001', 'SEED_ACCOUNT_PASSWORD_MUST_BE_RESET', 'Delivery Partner', 'Approved', UTC_TIMESTAMP()
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'demo.fleet@opsrescue.com');

INSERT INTO delivery_partner_profiles (user_id, partner_id, company_name, vehicle_number, operating_location)
SELECT u.id, 'DP-DEMO-001', 'NorthStar Cold Chain Logistics', 'TN-38-AX-2048', 'Chennai–Bengaluru Corridor'
FROM users u
WHERE u.email = 'demo.fleet@opsrescue.com'
  AND NOT EXISTS (SELECT 1 FROM delivery_partner_profiles p WHERE p.partner_id = 'DP-DEMO-001');

INSERT INTO detection_rules (rule_code, name, description, scope, threshold_label, keywords_csv, default_severity, is_active, updated_at)
SELECT 'TEMP-EXCURSION', 'Temperature excursion', 'Cold-chain sensor reading outside the committed range.', 'Cold chain', '> 8°C for 10 min', 'temperature,cold-chain,reefer,sensor', 'P1 CRITICAL', 1, UTC_TIMESTAMP()
WHERE NOT EXISTS (SELECT 1 FROM detection_rules WHERE rule_code = 'TEMP-EXCURSION');
INSERT INTO detection_rules (rule_code, name, description, scope, threshold_label, keywords_csv, default_severity, is_active, updated_at)
SELECT 'ETA-SLIP', 'ETA slip risk', 'Predicted route delay threatens the committed SLA window.', 'Line haul', '> 30 min delay', 'delay,eta,traffic,late', 'P2 HIGH', 1, UTC_TIMESTAMP()
WHERE NOT EXISTS (SELECT 1 FROM detection_rules WHERE rule_code = 'ETA-SLIP');
INSERT INTO detection_rules (rule_code, name, description, scope, threshold_label, keywords_csv, default_severity, is_active, updated_at)
SELECT 'VEHICLE-DOWN', 'Vehicle immobilisation', 'Vehicle telemetry indicates an operational stoppage.', 'Fleet', 'No movement for 15 min', 'breakdown,immobilized,stoppage,vehicle', 'P1 CRITICAL', 1, UTC_TIMESTAMP()
WHERE NOT EXISTS (SELECT 1 FROM detection_rules WHERE rule_code = 'VEHICLE-DOWN');

INSERT INTO operational_events (event_id, event_time, title, shipment_id, cargo, quantity, route, severity, status, origin, rule_code, incident_id, created_at)
SELECT 'EVT-DEMO-001', '09:42 AM', 'Temperature excursion detected', 'SHP-DEMO-1001', 'Vaccines and biologics', '420 cartons', 'Chennai → Bengaluru', 'P1 CRITICAL', 'Active Triage', 'IoT Telematics', 'TEMP-EXCURSION', 'INC-DEMO-001', UTC_TIMESTAMP()
WHERE NOT EXISTS (SELECT 1 FROM operational_events WHERE event_id = 'EVT-DEMO-001');
INSERT INTO operational_events (event_id, event_time, title, shipment_id, cargo, quantity, route, severity, status, origin, rule_code, incident_id, created_at)
SELECT 'EVT-DEMO-002', '10:05 AM', 'ETA slip on NH44 corridor', 'SHP-DEMO-1002', 'Automotive components', '18 pallets', 'Bengaluru → Hyderabad', 'P2 HIGH', 'Pending Triage', 'Carrier GPS', 'ETA-SLIP', NULL, UTC_TIMESTAMP()
WHERE NOT EXISTS (SELECT 1 FROM operational_events WHERE event_id = 'EVT-DEMO-002');
INSERT INTO operational_events (event_id, event_time, title, shipment_id, cargo, quantity, route, severity, status, origin, rule_code, incident_id, created_at)
SELECT 'EVT-DEMO-003', '10:16 AM', 'Vehicle breakdown reported', 'SHP-DEMO-1003', 'Retail replenishment', '32 pallets', 'Pune → Mumbai', 'P1 CRITICAL', 'Escalated', 'Carrier Mobile App', 'VEHICLE-DOWN', 'INC-DEMO-002', UTC_TIMESTAMP()
WHERE NOT EXISTS (SELECT 1 FROM operational_events WHERE event_id = 'EVT-DEMO-003');

INSERT INTO incidents (incident_id, incident_type, root_cause, severity, propagation_model, status, cargo_value, liquidated_penalty, remaining_sla_buffer_minutes, created_at, origin_event_id)
SELECT 'INC-DEMO-001', 'Cold-chain temperature excursion', 'Reefer unit compressor degradation caused sustained temperature drift.', 'P1 CRITICAL', 'Active Causal Graph', 'Investigating', 1850000.00, 125000.00, 42, UTC_TIMESTAMP(), 'EVT-DEMO-001'
WHERE NOT EXISTS (SELECT 1 FROM incidents WHERE incident_id = 'INC-DEMO-001');
INSERT INTO incidents (incident_id, incident_type, root_cause, severity, propagation_model, status, cargo_value, liquidated_penalty, remaining_sla_buffer_minutes, created_at, origin_event_id)
SELECT 'INC-DEMO-002', 'Vehicle immobilisation', 'Alternator failure stopped the assigned vehicle near Pune.', 'P1 CRITICAL', 'Active Causal Graph', 'Mitigating', 640000.00, 48000.00, 68, UTC_TIMESTAMP(), 'EVT-DEMO-003'
WHERE NOT EXISTS (SELECT 1 FROM incidents WHERE incident_id = 'INC-DEMO-002');

INSERT INTO impact_blast_radiuses (incident_id, root_incidents, shipments, purchase_orders, consignees)
SELECT 'INC-DEMO-001', 1, 3, 7, 12 WHERE NOT EXISTS (SELECT 1 FROM impact_blast_radiuses WHERE incident_id = 'INC-DEMO-001');
INSERT INTO impact_blast_radiuses (incident_id, root_incidents, shipments, purchase_orders, consignees)
SELECT 'INC-DEMO-002', 1, 2, 4, 6 WHERE NOT EXISTS (SELECT 1 FROM impact_blast_radiuses WHERE incident_id = 'INC-DEMO-002');

INSERT INTO impact_graph_nodes (incident_id, node_id, label, tier_level, node_type, status, subtitle, attributes_json)
SELECT 'INC-DEMO-001', 'N-DEMO-001', 'Reefer Unit RFR-2048', 1, 'Root Incident', 'Critical', 'Temperature sensor drift', '{"temperature":"11.4C","threshold":"8C"}' WHERE NOT EXISTS (SELECT 1 FROM impact_graph_nodes WHERE node_id = 'N-DEMO-001');
INSERT INTO impact_graph_nodes (incident_id, node_id, label, tier_level, node_type, status, subtitle, attributes_json)
SELECT 'INC-DEMO-001', 'N-DEMO-002', 'SHP-DEMO-1001', 2, 'Shipment', 'At Risk', 'Vaccines and biologics', '{"value":"1850000"}' WHERE NOT EXISTS (SELECT 1 FROM impact_graph_nodes WHERE node_id = 'N-DEMO-002');
INSERT INTO impact_graph_nodes (incident_id, node_id, label, tier_level, node_type, status, subtitle, attributes_json)
SELECT 'INC-DEMO-001', 'N-DEMO-003', 'Apollo Care Network', 3, 'Consignee', 'SLA Threatened', '12 facilities affected', '{"sla":"12:00 PM"}' WHERE NOT EXISTS (SELECT 1 FROM impact_graph_nodes WHERE node_id = 'N-DEMO-003');
INSERT INTO impact_graph_edges (incident_id, from_node, to_node, relationship, label, severity)
SELECT 'INC-DEMO-001', 'N-DEMO-001', 'N-DEMO-002', 'AFFECTS', 'Temperature breach', 'Critical' WHERE NOT EXISTS (SELECT 1 FROM impact_graph_edges WHERE incident_id = 'INC-DEMO-001' AND from_node = 'N-DEMO-001' AND to_node = 'N-DEMO-002');
INSERT INTO impact_graph_edges (incident_id, from_node, to_node, relationship, label, severity)
SELECT 'INC-DEMO-001', 'N-DEMO-002', 'N-DEMO-003', 'THREATENS', 'SLA exposure', 'High' WHERE NOT EXISTS (SELECT 1 FROM impact_graph_edges WHERE incident_id = 'INC-DEMO-001' AND from_node = 'N-DEMO-002' AND to_node = 'N-DEMO-003');

INSERT INTO impact_exposure_dossiers (incident_id, entity_id, entity_name, tier, risk_level, location, po_reference, value_at_risk, buffer_remaining_minutes, sla_penalty_rate, clinical_or_business_impact, assigned_carrier, cargo_details)
SELECT 'INC-DEMO-001', 'CON-DEMO-001', 'Apollo Care Network', 'Tier 1 Healthcare', 'Critical', 'Bengaluru', 'PO-ACN-7781', 920000.00, 42, '2.5% of shipment value', 'Critical vaccine replenishment for twelve facilities.', 'NorthStar Cold Chain Logistics', 'Temperature-controlled biologics' WHERE NOT EXISTS (SELECT 1 FROM impact_exposure_dossiers WHERE entity_id = 'CON-DEMO-001');

INSERT INTO incident_timeline_events (incident_id, event_time, stage, title, description, severity_badge, source)
SELECT 'INC-DEMO-001', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 38 MINUTE), 'Detection', 'Temperature excursion detected', 'Reefer telemetry crossed the committed temperature threshold.', 'CRITICAL', 'IoT Telematics' WHERE NOT EXISTS (SELECT 1 FROM incident_timeline_events WHERE incident_id = 'INC-DEMO-001' AND title = 'Temperature excursion detected');
INSERT INTO incident_timeline_events (incident_id, event_time, stage, title, description, severity_badge, source)
SELECT 'INC-DEMO-001', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 MINUTE), 'Triage', 'Operations team notified', 'Cold-chain control tower assigned the incident to the Chennai hub.', 'UPDATE', 'Control Tower' WHERE NOT EXISTS (SELECT 1 FROM incident_timeline_events WHERE incident_id = 'INC-DEMO-001' AND title = 'Operations team notified');

INSERT INTO sla_risk_assessments (incident_id, shipment_id, route, severity, breach_probability, risk_tier, risk_baseline_delta, time_to_sla_breach_minutes, hard_breach_threshold_time, projected_delay, committed_sla_window, financial_exposure, financial_exposure_type, remaining_buffer_badge)
SELECT 'INC-DEMO-001', 'SHP-DEMO-1001', 'Chennai → Bengaluru', 'P1 CRITICAL', 82.50, 'Critical breach risk', '+31%', 42, '11:30 AM', '55 min', 'Same-day 12:00 PM', 125000.00, 'Contractual liquidated damages', '42 min remaining' WHERE NOT EXISTS (SELECT 1 FROM sla_risk_assessments WHERE incident_id = 'INC-DEMO-001');
INSERT INTO sla_risk_assessments (incident_id, shipment_id, route, severity, breach_probability, risk_tier, risk_baseline_delta, time_to_sla_breach_minutes, hard_breach_threshold_time, projected_delay, committed_sla_window, financial_exposure, financial_exposure_type, remaining_buffer_badge)
SELECT 'INC-DEMO-002', 'SHP-DEMO-1003', 'Pune → Mumbai', 'P1 CRITICAL', 64.00, 'Elevated risk', '+18%', 68, '01:15 PM', '38 min', 'Same-day 02:00 PM', 48000.00, 'Contractual liquidated damages', '68 min remaining' WHERE NOT EXISTS (SELECT 1 FROM sla_risk_assessments WHERE incident_id = 'INC-DEMO-002');

INSERT INTO sla_contributing_factors (incident_id, sort_order, factor_name, severity_badge, contribution_percentage, description, key_metrics_json)
SELECT 'INC-DEMO-001', 1, 'Temperature drift duration', 'CRITICAL', 46, 'Sustained temperature variance is the primary breach driver.', '{"duration":"18 min","current":"11.4C"}' WHERE NOT EXISTS (SELECT 1 FROM sla_contributing_factors WHERE incident_id = 'INC-DEMO-001' AND sort_order = 1);
INSERT INTO sla_contributing_factors (incident_id, sort_order, factor_name, severity_badge, contribution_percentage, description, key_metrics_json)
SELECT 'INC-DEMO-001', 2, 'Cross-dock handoff', 'ELEVATED', 31, 'Controlled handoff time consumes part of the remaining SLA buffer.', '{"handoff":"22 min","buffer":"42 min"}' WHERE NOT EXISTS (SELECT 1 FROM sla_contributing_factors WHERE incident_id = 'INC-DEMO-001' AND sort_order = 2);
INSERT INTO sla_shipment_contexts (incident_id, consignee, master_sla, criticality, temperature_status, assigned_vehicle)
SELECT 'INC-DEMO-001', 'Apollo Care Network', 'Same-day delivery by 12:00 PM', 'Healthcare critical', '11.4°C / threshold 8°C', 'TN-38-AX-2048' WHERE NOT EXISTS (SELECT 1 FROM sla_shipment_contexts WHERE incident_id = 'INC-DEMO-001');

INSERT INTO incident_simulations (incident_id, shipment_id, recommended_strategy_id, recommendation_summary, key_tradeoff_finding, why_recommended, why_rejected_alternatives)
SELECT 'INC-DEMO-001', 'SHP-DEMO-1001', 'STRAT-DEMO-01', 'Transfer cargo to a validated spare reefer at Hosur.', 'Adds a controlled handoff but protects product integrity.', 'Highest SLA preservation probability with validated cold-chain capacity.', 'Direct recovery lacks sufficient temperature-control assurance.' WHERE NOT EXISTS (SELECT 1 FROM incident_simulations WHERE incident_id = 'INC-DEMO-001');
INSERT INTO simulation_strategies (incident_id, strategy_id, strategy_number, title, category_tag, description, is_recommended, recommendation_badge, predicted_delivery_time, delivery_margin, estimated_outlay, outlay_breakdown, expected_sla_outcome, sla_success_probability, liquidated_damages_impact, is_damages_avoided, operational_protocol, identified_constraints, operational_governance, required_approval_tier, governance_alert)
SELECT 'INC-DEMO-001', 'STRAT-DEMO-01', 1, 'Validated reefer transfer', 'RECOMMENDED', 'Transfer at the Hosur cross-dock with QA temperature sign-off.', 1, 'BEST SLA PROTECTION', '3h 10m', '+18m', 42000.00, 'Spare reefer + cross-dock', 'SLA protected', 91.00, 0.00, 1, 'QA witness, seal verification, temperature logger reset.', 'Spare reefer availability', 'Manager approval required before dispatch.', 'Tier 1', 'Cold-chain handoff must be witnessed.' WHERE NOT EXISTS (SELECT 1 FROM simulation_strategies WHERE strategy_id = 'STRAT-DEMO-01');

INSERT INTO recovery_executions (execution_id, incident_id, strategy_id, strategy_name, dispatched_at, estimated_rendezvous_at, status, assigned_partner, vehicle_id, current_location, action_notes)
SELECT 'EXEC-DEMO-001', 'INC-DEMO-001', 'STRAT-DEMO-01', 'Validated reefer transfer', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 12 MINUTE), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 18 MINUTE), 'Dispatched', 'NorthStar Cold Chain Logistics', 'TN-38-AX-2048', 'Hosur Cross-Dock', 'Driver and QA specialist dispatched; temperature logger active.' WHERE NOT EXISTS (SELECT 1 FROM recovery_executions WHERE execution_id = 'EXEC-DEMO-001');
INSERT INTO manager_approval_logs (incident_id, strategy_id, strategy_name, approved_by, approved_at, approval_tier, notes)
SELECT 'INC-DEMO-001', 'STRAT-DEMO-01', 'Validated reefer transfer', 'ramya.admin@opsrescue.com', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 10 MINUTE), 'Tier 1', 'Approved for cold-chain integrity and SLA protection.' WHERE NOT EXISTS (SELECT 1 FROM manager_approval_logs WHERE incident_id = 'INC-DEMO-001' AND strategy_id = 'STRAT-DEMO-01');
INSERT INTO accountability_trust_scores (incident_id, recovery_strategy_id, predicted_recovery_time_mins, actual_recovery_time_mins, trust_score_pct, prediction_accuracy_grade, variance_reason)
SELECT 'INC-DEMO-001', 'STRAT-DEMO-01', 190, 204, 94.00, 'A', 'Fourteen-minute variance due to QA handoff verification.' WHERE NOT EXISTS (SELECT 1 FROM accountability_trust_scores WHERE incident_id = 'INC-DEMO-001');

INSERT INTO sla_trend_points (incident_id, sort_order, time_label, normal_transit_probability, breach_curve_probability, is_current_point, is_hard_breach_threshold)
SELECT 'INC-DEMO-001', 1, '09:30', 92.00, 8.00, 0, 0 WHERE NOT EXISTS (SELECT 1 FROM sla_trend_points WHERE incident_id = 'INC-DEMO-001' AND sort_order = 1);
INSERT INTO sla_trend_points (incident_id, sort_order, time_label, normal_transit_probability, breach_curve_probability, is_current_point, is_hard_breach_threshold)
SELECT 'INC-DEMO-001', 2, '10:15', 55.00, 45.00, 1, 0 WHERE NOT EXISTS (SELECT 1 FROM sla_trend_points WHERE incident_id = 'INC-DEMO-001' AND sort_order = 2);
INSERT INTO sla_trend_points (incident_id, sort_order, time_label, normal_transit_probability, breach_curve_probability, is_current_point, is_hard_breach_threshold)
SELECT 'INC-DEMO-001', 3, '11:30', 18.00, 82.00, 0, 1 WHERE NOT EXISTS (SELECT 1 FROM sla_trend_points WHERE incident_id = 'INC-DEMO-001' AND sort_order = 3);
