-- database/migrations/006_create_events_table.sql
-- Description: Persists operational anomaly & telemetry events in MySQL

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `operational_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `event_id` VARCHAR(50) NOT NULL UNIQUE,
    `event_time` VARCHAR(30) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `shipment_id` VARCHAR(50) NOT NULL,
    `cargo` VARCHAR(150) NOT NULL,
    `quantity` VARCHAR(80) NOT NULL,
    `route` VARCHAR(150) NOT NULL,
    `severity` VARCHAR(50) NOT NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'Pending Triage',
    `origin` VARCHAR(150) NOT NULL,
    `rule_code` VARCHAR(50) NOT NULL,
    `incident_id` VARCHAR(50) NULL,
    `created_at` DATETIME NOT NULL DEFAULT (UTC_TIMESTAMP()),
    INDEX `idx_events_status` (`status`),
    INDEX `idx_events_severity` (`severity`)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
