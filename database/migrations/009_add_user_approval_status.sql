-- Adds approval workflow columns to the existing default database.
-- This script intentionally does not CREATE DATABASE or USE a schema.
SET @db_name = DATABASE();

SET @column_exists = (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = @db_name AND table_name = 'users' AND column_name = 'approval_status'
);
SET @sql = IF(
    @column_exists = 0,
    'ALTER TABLE users ADD COLUMN approval_status VARCHAR(20) NOT NULL DEFAULT ''Approved'' AFTER role',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @column_exists = (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = @db_name AND table_name = 'users' AND column_name = 'reviewed_by'
);
SET @sql = IF(
    @column_exists = 0,
    'ALTER TABLE users ADD COLUMN reviewed_by INT NULL AFTER approval_status',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @column_exists = (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = @db_name AND table_name = 'users' AND column_name = 'reviewed_at'
);
SET @sql = IF(
    @column_exists = 0,
    'ALTER TABLE users ADD COLUMN reviewed_at DATETIME NULL AFTER reviewed_by',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE users
SET approval_status = 'Approved'
WHERE approval_status IS NULL OR TRIM(approval_status) = '';
