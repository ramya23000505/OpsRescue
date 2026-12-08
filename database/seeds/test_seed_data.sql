-- database/seeds/test_seed_data.sql
-- DEV ONLY: Excluded from production. Does NOT create a default Admin or plain-text passwords.
-- NOTE: For login-capable demo accounts, register via POST /api/Auth/register so
--       ASP.NET Core PasswordHasher hashes credentials securely.
USE `opsrescue`;
SET NAMES utf8mb4;

-- 1. Operations Manager (Locked placeholder password - non-login schema test)
START TRANSACTION;
INSERT IGNORE INTO `users` (`firstname`, `lastname`, `username`, `email`, `phone_number`, `password`, `role`)
VALUES ('Alex', 'Mercer', 'alex_mercer', 'alex.mercer@opsrescue.com', '+919812345678',
        '!LOCKED_DEV_PLACEHOLDER_REGISTER_VIA_API!', 'Operations Manager');
SET @mgr_id = (SELECT `id` FROM `users` WHERE `username` = 'alex_mercer' LIMIT 1);

INSERT IGNORE INTO `operations_manager_profiles` (`user_id`, `employee_id`, `department`, `branch_location`, `designation`)
VALUES (@mgr_id, 'EMP-OM-901', 'Cold-Chain Logistics', 'Hosur Logistics Hub', 'Tier 2 Manager');
COMMIT;

-- 2. Operations User
START TRANSACTION;
INSERT IGNORE INTO `users` (`firstname`, `lastname`, `username`, `email`, `phone_number`, `password`, `role`)
VALUES ('Kiran', 'Sharma', 'kiran_ops', 'kiran.sharma@opsrescue.com', '+919812345679',
        '!LOCKED_DEV_PLACEHOLDER_REGISTER_VIA_API!', 'Operations User');
SET @usr_id = (SELECT `id` FROM `users` WHERE `username` = 'kiran_ops' LIMIT 1);

INSERT IGNORE INTO `operations_user_profiles` (`user_id`, `employee_id`, `department`, `branch_location`, `designation`)
VALUES (@usr_id, 'EMP-OU-402', 'Incident Triage', 'BLR South Cross-Dock', 'Triage Lead');
COMMIT;

-- 3. Delivery Partner
START TRANSACTION;
INSERT IGNORE INTO `users` (`firstname`, `lastname`, `username`, `email`, `phone_number`, `password`, `role`)
VALUES ('Murugan', 'D', 'driver_murugan', 'murugan@transexpress.com', '+919812345680',
        '!LOCKED_DEV_PLACEHOLDER_REGISTER_VIA_API!', 'Delivery Partner');
SET @drv_id = (SELECT `id` FROM `users` WHERE `username` = 'driver_murugan' LIMIT 1);

INSERT IGNORE INTO `delivery_partner_profiles` (`user_id`, `partner_id`, `company_name`, `vehicle_number`, `operating_location`)
VALUES (@drv_id, 'PARTNER-TRK-882', 'TransExpress Logistics', 'TRK-882 (Reefer)', 'NH-48 Corridor');
COMMIT;

-- 4. Verify Unified Output (Role-to-Profile Alignment)
SELECT
    u.id AS user_id,
    CONCAT(u.firstname, ' ', u.lastname) AS full_name,
    u.username,
    u.email,
    u.role,
    COALESCE(omp.employee_id, oup.employee_id, 'N/A') AS emp_id,
    COALESCE(dpp.partner_id, 'N/A') AS partner_id,
    COALESCE(dpp.vehicle_number, 'N/A') AS vehicle
FROM `users` u
LEFT JOIN `operations_manager_profiles` omp ON u.id = omp.user_id
LEFT JOIN `operations_user_profiles` oup ON u.id = oup.user_id
LEFT JOIN `delivery_partner_profiles` dpp ON u.id = dpp.user_id;