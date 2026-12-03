USE `authpractice`;

-- Step 1: Inspect all character columns and character sets
SELECT TABLE_NAME, COLUMN_NAME, CHARACTER_SET_NAME
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'authpractice'
  AND DATA_TYPE IN ('varchar', 'text', 'mediumtext', 'longtext', 'char')
ORDER BY TABLE_NAME, ORDINAL_POSITION;

-- Patch mojibake across all operational intelligence tables

-- incidents
UPDATE `incidents`
SET
    `route` = REPLACE(REPLACE(REPLACE(`route`, _utf8mb4'├é┬À', _utf8mb4'·'), _utf8mb4'├ó┼á┬¼', _utf8mb4'➔'), _utf8mb4'->', _utf8mb4'➔'),
    `cargo_description` = REPLACE(`cargo_description`, _utf8mb4'├é┬░C', _utf8mb4'°C')
WHERE `route` LIKE _utf8mb4'%├%' OR `route` LIKE '%->%' OR `cargo_description` LIKE _utf8mb4'%├%';

-- impact_exposure_dossiers
UPDATE `impact_exposure_dossiers`
SET
    `location` = REPLACE(`location`, _utf8mb4'├é┬À', _utf8mb4'·'),
    `value_at_risk` = REPLACE(`value_at_risk`, _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹'),
    `sla_penalty_rate` = REPLACE(`sla_penalty_rate`, _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹'),
    `clinical_impact` = REPLACE(REPLACE(REPLACE(`clinical_impact`, _utf8mb4'├é┬░C', _utf8mb4'°C'), _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹'), _utf8mb4'├é┬À', _utf8mb4'·'),
    `cargo` = REPLACE(`cargo`, _utf8mb4'├é┬░C', _utf8mb4'°C');

-- incident_simulations
UPDATE `incident_simulations`
SET
    `summary_text` = REPLACE(REPLACE(REPLACE(`summary_text`, _utf8mb4'├é┬░C', _utf8mb4'°C'), _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹'), _utf8mb4'├é┬À', _utf8mb4'·'),
    `estimated_savings` = REPLACE(`estimated_savings`, _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹');

-- simulation_strategies
UPDATE `simulation_strategies`
SET
    `recommendation_badge` = REPLACE(REPLACE(`recommendation_badge`, _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹'), _utf8mb4'├é┬À', _utf8mb4'·'),
    `operational_protocol` = REPLACE(REPLACE(REPLACE(`operational_protocol`, _utf8mb4'├é┬░C', _utf8mb4'°C'), _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹'), _utf8mb4'├é┬À', _utf8mb4'·'),
    `operational_governance` = REPLACE(REPLACE(`operational_governance`, _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹'), _utf8mb4'├é┬À', _utf8mb4'·'),
    `identified_constraints` = REPLACE(REPLACE(`identified_constraints`, _utf8mb4'├é┬░C', _utf8mb4'°C'), _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹'),
    `governance_alert` = REPLACE(`governance_alert`, _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹');

-- sla_risk_assessments
UPDATE `sla_risk_assessments`
SET
    `risk_category` = REPLACE(`risk_category`, _utf8mb4'├é┬À', _utf8mb4'·'),
    `financial_exposure_display` = REPLACE(`financial_exposure_display`, _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹');

-- sla_trend_points
UPDATE `sla_trend_points`
SET
    `annotation_label` = REPLACE(REPLACE(`annotation_label`, _utf8mb4'├é┬À', _utf8mb4'·'), _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹');

-- sla_contributing_factors
UPDATE `sla_contributing_factors`
SET
    `impact_weight` = REPLACE(`impact_weight`, _utf8mb4'├é┬À', _utf8mb4'·'),
    `factor_description` = REPLACE(REPLACE(`factor_description`, _utf8mb4'├é┬░C', _utf8mb4'°C'), _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹');

-- sla_shipment_contexts
UPDATE `sla_shipment_contexts`
SET
    `cargo_type` = REPLACE(`cargo_type`, _utf8mb4'├é┬░C', _utf8mb4'°C'),
    `sla_conditions` = REPLACE(REPLACE(REPLACE(`sla_conditions`, _utf8mb4'├é┬░C', _utf8mb4'°C'), _utf8mb4'├óÔÇÜ┬╣', _utf8mb4'₹'), _utf8mb4'├é┬À', _utf8mb4'·');

-- Verify clean symbols on INC-1001 and INC-1004
SELECT `incident_id`, `route`, `cargo_description`
FROM `incidents`
WHERE `incident_id` IN ('INC-1001', 'INC-1004');

SELECT `incident_id`, `consignee_name`, `sla_penalty_rate`, `cargo`
FROM `impact_exposure_dossiers`
WHERE `incident_id` = 'INC-1001';

SELECT `incident_id`, `strategy_code`, `recommendation_badge`, `operational_protocol`
FROM `simulation_strategies`
WHERE `incident_id` IN ('INC-1001', 'INC-1004');