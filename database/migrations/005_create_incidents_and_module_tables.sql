USE `authpractice`;
-- Incidents (Control Tower Disruption List)
CREATE TABLE IF NOT EXISTS `incidents` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `incident_id` VARCHAR(50) NOT NULL UNIQUE,
    `incident_type` VARCHAR(100) NOT NULL,
    `shipment_id` VARCHAR(50) NOT NULL,
    `cargo_description` VARCHAR(255) NOT NULL,
    `route` VARCHAR(255) NOT NULL,
    `severity` VARCHAR(50) NOT NULL,
    `status` VARCHAR(50) NOT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_incidents_status` (`status`),
    INDEX `idx_incidents_severity` (`severity`),
    INDEX `idx_incidents_shipment_id` (`shipment_id`)
);
-- Incident Timelines (History Modal)
CREATE TABLE IF NOT EXISTS `incident_timelines` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `incident_id` VARCHAR(50) NOT NULL,
    `stage_number` INT NOT NULL,
    `stage_name` VARCHAR(100) NOT NULL,
    `status` VARCHAR(50) NOT NULL,
    `details` TEXT NOT NULL,
    `timestamp` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY `uq_timeline_incident_stage` (`incident_id`, `stage_number`),
    CONSTRAINT `fk_timeline_incident` FOREIGN KEY (`incident_id`)
        REFERENCES `incidents` (`incident_id`) ON DELETE CASCADE ON UPDATE CASCADE
);
-- Impact Exposure Dossiers
CREATE TABLE IF NOT EXISTS `impact_exposure_dossiers` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `incident_id` VARCHAR(50) NOT NULL,
    `consignee_tier` VARCHAR(80) NOT NULL,
    `consignee_name` VARCHAR(150) NOT NULL,
    `location` VARCHAR(150) NOT NULL,
    `po_reference` VARCHAR(50) NOT NULL,
    `value_at_risk` VARCHAR(50) NOT NULL,
    `buffer_remaining` VARCHAR(50) NOT NULL,
    `sla_penalty_rate` VARCHAR(50) NOT NULL,
    `clinical_impact` TEXT NOT NULL,
    `assigned_carrier` VARCHAR(100) NOT NULL,
    `cargo` VARCHAR(150) NOT NULL,
    UNIQUE KEY `uq_impact_inc_po` (`incident_id`, `po_reference`),
    CONSTRAINT `fk_impact_incident` FOREIGN KEY (`incident_id`)
        REFERENCES `incidents` (`incident_id`) ON DELETE CASCADE ON UPDATE CASCADE
);
--  SLA Risk Detailed Tables
CREATE TABLE IF NOT EXISTS `sla_risk_assessments` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `incident_id` VARCHAR(50) NOT NULL UNIQUE,
    `breach_probability` DECIMAL(5,2) NOT NULL,
    `risk_category` VARCHAR(100) NOT NULL,
    `time_to_breach` VARCHAR(50) NOT NULL,
    `hard_breach_cutoff` VARCHAR(50) NOT NULL,
    `projected_delay` VARCHAR(50) NOT NULL,
    `financial_exposure_display` VARCHAR(50) NOT NULL,
    `financial_exposure_amount` DECIMAL(12,2) NOT NULL,
    `assessed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_slarisk_incident` FOREIGN KEY (`incident_id`)
        REFERENCES `incidents` (`incident_id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `sla_trend_points` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `incident_id` VARCHAR(50) NOT NULL,
    `time_label` VARCHAR(20) NOT NULL,
    `probability` DECIMAL(5,2) NOT NULL,
    `annotation_label` VARCHAR(150) NULL,
    UNIQUE KEY `uq_trend_inc_time` (`incident_id`, `time_label`),
    CONSTRAINT `fk_trend_incident` FOREIGN KEY (`incident_id`)
        REFERENCES `incidents` (`incident_id`) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS `sla_contributing_factors` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `incident_id` VARCHAR(50) NOT NULL,
    `factor_name` VARCHAR(100) NOT NULL,
    `impact_weight` VARCHAR(80) NOT NULL,
    `factor_description` TEXT NOT NULL,
    `delay_impact` VARCHAR(50) NOT NULL,
    UNIQUE KEY `uq_factor_inc_name` (`incident_id`, `factor_name`),
    CONSTRAINT `fk_factor_incident` FOREIGN KEY (`incident_id`)
        REFERENCES `incidents` (`incident_id`) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS `sla_shipment_contexts` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `incident_id` VARCHAR(50) NOT NULL UNIQUE,
    `consignee` VARCHAR(150) NOT NULL,
    `master_sla` VARCHAR(150) NOT NULL,
    `cargo_type` VARCHAR(150) NOT NULL,
    `sla_conditions` VARCHAR(255) NOT NULL,
    CONSTRAINT `fk_context_incident` FOREIGN KEY (`incident_id`)
        REFERENCES `incidents` (`incident_id`) ON DELETE CASCADE ON UPDATE CASCADE
);
-- Incident Simulations & Strategies
CREATE TABLE IF NOT EXISTS `incident_simulations` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `incident_id` VARCHAR(50) NOT NULL UNIQUE,
    `recommended_strategy_code` VARCHAR(50) NOT NULL,
    `summary_text` TEXT NOT NULL,
    `estimated_savings` VARCHAR(50) NOT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_sim_incident` FOREIGN KEY (`incident_id`)
        REFERENCES `incidents` (`incident_id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `simulation_strategies` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `strategy_code` VARCHAR(50) NOT NULL,
    `incident_id` VARCHAR(50) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `category` VARCHAR(50) NOT NULL,
    `predicted_delivery` VARCHAR(80) NOT NULL,
    `estimated_outlay` DECIMAL(10,2) NOT NULL,
    `sla_success_probability` DECIMAL(5,2) NOT NULL,
    `is_recommended` BOOLEAN NOT NULL DEFAULT FALSE,
    `recommendation_badge` VARCHAR(120) NULL,
    `operational_protocol` TEXT NOT NULL,
    `operational_governance` TEXT NULL,
    `identified_constraints` TEXT NULL,
    `governance_alert` TEXT NULL,
    `required_approval_tier` VARCHAR(50) NOT NULL,
    UNIQUE KEY `uq_sim_strat_inc_code` (`incident_id`, `strategy_code`),
    CONSTRAINT `fk_simstrat_incident` FOREIGN KEY (`incident_id`)
        REFERENCES `incidents` (`incident_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Policy & Manager Approval Logs
CREATE TABLE IF NOT EXISTS `manager_approval_audits` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `incident_id` VARCHAR(50) NOT NULL,
    `strategy_code` VARCHAR(50) NOT NULL,
    `manager_username` VARCHAR(100) NOT NULL,
    `approval_status` VARCHAR(50) NOT NULL,
    `approval_tier` VARCHAR(50) NOT NULL,
    `approval_reason` TEXT NOT NULL,
    `approved_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_approval_incident` (`incident_id`),
    CONSTRAINT `fk_approval_incident` FOREIGN KEY (`incident_id`)
        REFERENCES `incidents` (`incident_id`) ON DELETE CASCADE ON UPDATE CASCADE
);
-- Governed Recovery Executions
CREATE TABLE IF NOT EXISTS `recovery_executions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `execution_id` VARCHAR(50) NOT NULL UNIQUE,
    `incident_id` VARCHAR(50) NOT NULL,
    `strategy_code` VARCHAR(50) NOT NULL,
    `status` VARCHAR(50) NOT NULL,
    `assigned_relief_carrier` VARCHAR(80) NOT NULL,
    `primary_carrier` VARCHAR(80) NOT NULL,
    `rendezvous_location` VARCHAR(150) NOT NULL,
    `dispatched_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `resolved_at` DATETIME NULL,
    INDEX `idx_exec_incident` (`incident_id`),
    CONSTRAINT `fk_exec_incident` FOREIGN KEY (`incident_id`)
        REFERENCES `incidents` (`incident_id`) ON DELETE CASCADE ON UPDATE CASCADE
);
-- Accountability & Trust Scores
CREATE TABLE IF NOT EXISTS `accountability_trust_scores` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `incident_id` VARCHAR(50) NOT NULL UNIQUE,
    `predicted_recovery_time_minutes` INT NOT NULL,
    `actual_recovery_time_minutes` INT NOT NULL,
    `predicted_cost` DECIMAL(10,2) NOT NULL,
    `actual_cost` DECIMAL(10,2) NOT NULL,
    `sla_outcome` VARCHAR(80) NOT NULL,
    `trust_score_percentage` DECIMAL(5,2) NOT NULL,
    `evaluated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_trust_incident` FOREIGN KEY (`incident_id`)
        REFERENCES `incidents` (`incident_id`) ON DELETE CASCADE ON UPDATE CASCADE
);