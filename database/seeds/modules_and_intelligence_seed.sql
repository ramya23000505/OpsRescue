USE `authpractice`;

-- Impact Exposure Dossiers (INC-1001)
INSERT INTO `impact_exposure_dossiers`
(`incident_id`, `consignee_tier`, `consignee_name`, `location`, `po_reference`, `value_at_risk`, `buffer_remaining`, `sla_penalty_rate`, `clinical_impact`, `assigned_carrier`, `cargo`)
VALUES
('INC-1001', 'TIER-1 STRATEGIC CONSIGNEE', 'Apollo Hospitals & Research Centre', _utf8mb4'BLR North Oncology Campus · Bangalore', 'PO-99104', _utf8mb4'₹72.0 Lakhs', '38 mins', _utf8mb4'₹1.2L / hour', _utf8mb4'Outpatient surgery oncology ward stockout projected at 11:30 AM IST if cold-chain (2°C-8°C) is breached.', 'TransExpress (TRK-882)', _utf8mb4'2,400 Vaccine Vials (2°C-8°C Verified)'),
('INC-1001', 'TIER-2 STRATEGIC CONSIGNEE', 'Fortis Healthcare Hub',              _utf8mb4'Bannerghatta Center · Bangalore',        'PO-99112', _utf8mb4'₹46.5 Lakhs', '1h 15m',  _utf8mb4'₹45,000 / hour', _utf8mb4'Surgical consumables delivery delay; cross-dock sync required.',                                        'BlueDart Partner (TRK-914)', _utf8mb4'Cryogenic Surgical Kits (2°C-8°C)')
ON DUPLICATE KEY UPDATE
    `sla_penalty_rate` = VALUES(`sla_penalty_rate`),
    `clinical_impact`  = VALUES(`clinical_impact`),
    `cargo`            = VALUES(`cargo`);

-- SLA Risk Assessment, Trends, Factors & Context (INC-1001)
INSERT INTO `sla_risk_assessments`
(`incident_id`, `breach_probability`, `risk_category`, `time_to_breach`, `hard_breach_cutoff`, `projected_delay`, `financial_exposure_display`, `financial_exposure_amount`)
VALUES
('INC-1001', 94.20, _utf8mb4'Critical Risk · +18.4% vs baseline', '38 min', '11:30 AM IST', '+1h 48m', _utf8mb4'₹1.35L', 135000.00)
ON DUPLICATE KEY UPDATE
    `breach_probability`         = VALUES(`breach_probability`),
    `financial_exposure_display` = VALUES(`financial_exposure_display`);

INSERT INTO `sla_trend_points` (`incident_id`, `time_label`, `probability`, `annotation_label`)
VALUES
('INC-1001', '09:30',  10.50, NULL),
('INC-1001', '10:00',  22.00, NULL),
('INC-1001', '10:30',  94.20, _utf8mb4'NOW: 94.2% · Critical Breach Alert'),
('INC-1001', '11:00',  98.00, NULL),
('INC-1001', '11:30', 100.00, _utf8mb4'Hard SLA Breach · 11:30 AM IST')
ON DUPLICATE KEY UPDATE
    `annotation_label` = VALUES(`annotation_label`);

INSERT INTO `sla_contributing_factors` (`incident_id`, `factor_name`, `impact_weight`, `factor_description`, `delay_impact`)
VALUES
('INC-1001', 'Vehicle Immobilization',    _utf8mb4'Critical · 58% Contributor', _utf8mb4'Mechanical brake caliper lock on NH-48 KM 142.4. Mobile van ETA 14 min.', '+52m delay'),
('INC-1001', 'Route Congestion',          _utf8mb4'High · 24% Contributor',     _utf8mb4'BLR South arterial backlog (4.2 km queue · flow 18/55 km/h).',           '+28m delay'),
('INC-1001', 'Remaining Delivery Buffer', _utf8mb4'High · 18% Contributor',     _utf8mb4'ETA exceeds grace window (60m). Temp safe at +4.1°C (2°C-8°C range).',   '+18m deficit')
ON DUPLICATE KEY UPDATE
    `impact_weight`      = VALUES(`impact_weight`),
    `factor_description` = VALUES(`factor_description`);

INSERT INTO `sla_shipment_contexts` (`incident_id`, `consignee`, `master_sla`, `cargo_type`, `sla_conditions`)
VALUES
('INC-1001', 'Apollo Hospitals & Research Centre', 'Tier 1 Cold-Chain', _utf8mb4'Medical Biologics (2°C-8°C)', _utf8mb4'Zero excursion > 8°C · Hard cutoff 11:30 AM IST · Penalty ₹1.2L/hr')
ON DUPLICATE KEY UPDATE
    `cargo_type`     = VALUES(`cargo_type`),
    `sla_conditions` = VALUES(`sla_conditions`);

-- Simulations & Strategies (INC-1001 & INC-1004)
INSERT INTO `incident_simulations` (`incident_id`, `recommended_strategy_code`, `summary_text`, `estimated_savings`)
VALUES
('INC-1001', 'STRAT-02', _utf8mb4'Relief Cross-Dock Transfer preserves 2°C-8°C cold chain and avoids ₹1,35,000 penalty.', _utf8mb4'₹1,00,500'),
('INC-1004', 'STRAT-04', _utf8mb4'Rapid thermal stabilization preserves Biologics Lot B (2°C-8°C) prior to Coimbatore arrival.', _utf8mb4'₹82,000')
ON DUPLICATE KEY UPDATE
    `summary_text`      = VALUES(`summary_text`),
    `estimated_savings` = VALUES(`estimated_savings`);

INSERT INTO `simulation_strategies`
(`strategy_code`, `incident_id`, `title`, `category`, `predicted_delivery`, `estimated_outlay`, `sla_success_probability`, `is_recommended`, `recommendation_badge`, `operational_protocol`, `operational_governance`, `identified_constraints`, `governance_alert`, `required_approval_tier`)
VALUES
('STRAT-01', 'INC-1001', 'Alternate Route Bypass',     'Continuation', '11:42 AM IST (+12m Breach)', 18500.00, 42.00, FALSE, 'Continuation',
 _utf8mb4'Driver Murugan remains in TRK-882. Reroutes via SH-116. Zero cross-loading.',
 NULL,
 _utf8mb4'High recurrence risk on alternator belt. Exceeds duty limit by 38 mins.',
 NULL, 'Tier 1'),

('STRAT-02', 'INC-1001', 'Relief Cross-Dock Transfer', 'Optimized',    '11:24 AM IST (-6m Margin)',  34500.00, 97.80, TRUE,  _utf8mb4'RECOMMENDED STRATEGY · Zero SLA Breach',
 _utf8mb4'Dispatch reefer TRK-914 from Hosur Hub (2°C-8°C). Rendezvous at KM 145 Rest Area; bypass via NICE expressway.',
 _utf8mb4'Dual-driver Murugan/Kiran sign-off. Within Tier 2 ceiling (₹50,000).',
 NULL, NULL, 'Tier 2'),

('STRAT-03', 'INC-1001', 'Secondary Depot Swap',       'Stock Swap',   '11:28 AM IST (-2m Margin)',  58000.00, 98.20, FALSE, 'Stock Swap',
 _utf8mb4'Release reserve batch #VAC-992 from Nelamangala Depot via BlueDart reefer van (2°C-8°C).',
 NULL, NULL,
 _utf8mb4'Depletes hospital buffer. Mandates Tier 4 VP authorization (> ₹50,000 threshold).',
 'Tier 4'),

('STRAT-04', 'INC-1004', 'Cryogenic Relay Swap',       'Optimized',    '12:10 PM IST (-15m Margin)', 29000.00, 96.50, TRUE,  _utf8mb4'RECOMMENDED STRATEGY · Thermal Safe',
 _utf8mb4'Transfer Biologics Lot B at Salem Cross-Dock to backup unit TRK-922 maintaining 2°C-8°C.',
 _utf8mb4'Authorized under Tier 2 ceiling (₹50,000).',
 NULL, NULL, 'Tier 2')
ON DUPLICATE KEY UPDATE
    `recommendation_badge`   = VALUES(`recommendation_badge`),
    `operational_protocol`   = VALUES(`operational_protocol`),
    `operational_governance` = VALUES(`operational_governance`),
    `identified_constraints` = VALUES(`identified_constraints`),
    `governance_alert`       = VALUES(`governance_alert`);

-- Manager Approval Logs
INSERT INTO `manager_approval_audits`
(`incident_id`, `strategy_code`, `manager_username`, `approval_status`, `approval_tier`, `approval_reason`)
VALUES
('INC-1001', 'STRAT-02', 'alex_mercer', 'Approved', 'Tier 2', _utf8mb4'Pre-approved cold-chain transshipment (₹34,500) to protect Apollo BLR vaccine SLA buffer.');

-- Governed Recovery Executions
INSERT INTO `recovery_executions`
(`execution_id`, `incident_id`, `strategy_code`, `status`, `assigned_relief_carrier`, `primary_carrier`, `rendezvous_location`)
VALUES
('EXEC-901', 'INC-1001', 'STRAT-02', 'Dispatched', 'TRK-914 (Hosur Hub)', 'TRK-882 (Murugan)', 'KM 145 Rest Area (NICE Expressway)')
ON DUPLICATE KEY UPDATE
    `status` = VALUES(`status`);

-- Accountability & Trust Score 
INSERT INTO `accountability_trust_scores`
(`incident_id`, `predicted_recovery_time_minutes`, `actual_recovery_time_minutes`, `predicted_cost`, `actual_cost`, `sla_outcome`, `trust_score_percentage`)
VALUES
('INC-1001', 42, 38, 28500.00, 31200.00, 'SLA Preserved (54/55 On-Time)', 96.40)
ON DUPLICATE KEY UPDATE
    `actual_recovery_time_minutes` = VALUES(`actual_recovery_time_minutes`),
    `trust_score_percentage`       = VALUES(`trust_score_percentage`);