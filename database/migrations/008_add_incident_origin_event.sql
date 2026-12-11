SET NAMES utf8mb4;

SET @col_exists := (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'incidents' AND COLUMN_NAME = 'origin_event_id'
);
SET @sql := IF(@col_exists = 0,
    'ALTER TABLE incidents ADD COLUMN origin_event_id VARCHAR(50) NULL AFTER incident_id, ADD INDEX idx_incidents_origin_event_id (origin_event_id);',
    'SELECT ''origin_event_id already exists'';'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
