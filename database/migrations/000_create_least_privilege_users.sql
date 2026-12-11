-- Purpose: Create opsrescue schema and separate least-privilege MySQL
--          accounts for migrations vs. runtime ASP.NET Core API access.
-- Note: Replace password placeholders from a secure secret store.
--       Do NOT commit real passwords to Git.

SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS `opsrescue`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- 1. Migration account (DDL + DML on opsrescue.* only)
CREATE USER IF NOT EXISTS 'opsrescue_migrator'@'127.0.0.1'
  IDENTIFIED BY '<REPLACE_WITH_MIGRATOR_PASSWORD>';

GRANT SELECT, INSERT, UPDATE, DELETE,
      CREATE, ALTER, DROP, INDEX, REFERENCES, TRIGGER
  ON `opsrescue`.*
  TO 'opsrescue_migrator'@'127.0.0.1';

-- 2. Runtime application account (DML only on opsrescue.* - used by DB_Connect)
CREATE USER IF NOT EXISTS 'opsrescue_app'@'127.0.0.1'
  IDENTIFIED BY '<REPLACE_WITH_APP_PASSWORD>';

GRANT SELECT, INSERT, UPDATE, DELETE
  ON `opsrescue`.*
  TO 'opsrescue_app'@'127.0.0.1';

FLUSH PRIVILEGES;
