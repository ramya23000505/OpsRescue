-- database/seeds/test_seed_data.sql
-- DEV ONLY: Excluded from production. Does NOT create a default Admin or plain-text passwords.
-- NOTE: For login-capable demo accounts, register via POST /api/Auth/register so
--       ASP.NET Core PasswordHasher hashes credentials securely.
-- Default off. Set @opsrescue_enable_test_seed = 1 in this same MySQL session to opt in.
SET @opsrescue_enable_test_seed := COALESCE(@opsrescue_enable_test_seed, 0);
SET NAMES utf8mb4;

-- 1. Operations Manager (Locked placeholder password - non-login schema test)
START TRANSACTION;
INSERT IGNORE INTO `users` (`firstname`, `lastname`, `username`, `email`, `phone_number`, `password`, `role`)
SELECT 'Alex', 'Mercer', 'alex_mercer', 'alex.mercer@opsrescue.com', '+919812345678',
       '!LOCKED_DEV_PLACEHOLDER_REGISTER_VIA_API!', 'Operations Manager'
WHERE @opsrescue_enable_test_seed = 1;
SET @mgr_id = (SELECT `id` FROM `users` WHERE `username` = 'alex_mercer' LIMIT 1);

INSERT IGNORE INTO `operations_manager_profiles` (`user_id`, `employee_id`, `department`, `branch_location`, `designation`)
SELECT @mgr_id, 'EMP-OM-901', 'Cold-Chain Logistics', 'Hosur Logistics Hub', 'Tier 2 Manager'
WHERE @opsrescue_enable_test_seed = 1;
COMMIT;

-- 2. Operations User
START TRANSACTION;
INSERT IGNORE INTO `users` (`firstname`, `lastname`, `username`, `email`, `phone_number`, `password`, `role`)
SELECT 'Kiran', 'Sharma', 'kiran_ops', 'kiran.sharma@opsrescue.com', '+919812345679',
       '!LOCKED_DEV_PLACEHOLDER_REGISTER_VIA_API!', 'Operations User'
WHERE @opsrescue_enable_test_seed = 1;
SET @usr_id = (SELECT `id` FROM `users` WHERE `username` = 'kiran_ops' LIMIT 1);

INSERT IGNORE INTO `operations_user_profiles` (`user_id`, `employee_id`, `department`, `branch_location`, `designation`)
SELECT @usr_id, 'EMP-OU-402', 'Incident Triage', 'BLR South Cross-Dock', 'Triage Lead'
WHERE @opsrescue_enable_test_seed = 1;
COMMIT;

-- 3. Delivery Partner
START TRANSACTION;
INSERT IGNORE INTO `users` (`firstname`, `lastname`, `username`, `email`, `phone_number`, `password`, `role`)
SELECT 'Murugan', 'D', 'driver_murugan', 'murugan@transexpress.com', '+919812345680',
       '!LOCKED_DEV_PLACEHOLDER_REGISTER_VIA_API!', 'Delivery Partner'
WHERE @opsrescue_enable_test_seed = 1;
SET @drv_id = (SELECT `id` FROM `users` WHERE `username` = 'driver_murugan' LIMIT 1);

INSERT IGNORE INTO `delivery_partner_profiles` (`user_id`, `partner_id`, `company_name`, `vehicle_number`, `operating_location`)
SELECT @drv_id, 'PARTNER-TRK-882', 'TransExpress Logistics', 'TRK-882 (Reefer)', 'NH-48 Corridor'
WHERE @opsrescue_enable_test_seed = 1;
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
LEFT JOIN `delivery_partner_profiles` dpp ON u.id = dpp.user_id
WHERE @opsrescue_enable_test_seed = 1
  AND u.username IN ('alex_mercer', 'kiran_ops', 'driver_murugan');
