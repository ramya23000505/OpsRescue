-- database/migrations/007_create_detection_rules_table.sql
-- Persistent, editable detection rules for global multimodal logistics scenarios.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `detection_rules` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `rule_code` VARCHAR(20) NOT NULL UNIQUE,
    `name` VARCHAR(120) NOT NULL,
    `description` TEXT NOT NULL,
    `scope` VARCHAR(60) NOT NULL,
    `threshold_label` VARCHAR(80) NOT NULL,
    `keywords_csv` TEXT NOT NULL,
    `default_severity` VARCHAR(30) NOT NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `updated_at` DATETIME NOT NULL DEFAULT (UTC_TIMESTAMP()) ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_detection_rules_active` (`is_active`),
    INDEX `idx_detection_rules_scope` (`scope`)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
