-- database/seeds/test_seed_data.sql
-- Idempotent demo user & verification seed using ASP.NET Core Identity PBKDF2 hashes (demo password: Password@123)
USE authpractice;

-- 1. Insert Operations Manager (idempotent)
INSERT IGNORE INTO users (firstname, lastname, username, email, phone_number, password, role)
VALUES ('Alex', 'Mercer', 'alex_mercer', 'alex.mercer@opsrescue.com', '+919812345678',
        'AQAAAAIAAYagAAAAEG14Y0ZhHgnfgUmKrb4qg4d2c9z4rmUN2q63AJaJ3ASfA8K583JXh0TpZL6l16CFyw==', 'Operations Manager');
SET @mgr_id = (SELECT id FROM users WHERE username = 'alex_mercer' LIMIT 1);

INSERT IGNORE INTO operations_manager_profiles (user_id, employee_id, department, branch_location, designation)
VALUES (@mgr_id, 'EMP-OM-901', 'Cold-Chain Logistics', 'Hosur Logistics Hub', 'Tier 2 Manager');

-- 2. Insert Operations User (idempotent)
INSERT IGNORE INTO users (firstname, lastname, username, email, phone_number, password, role)
VALUES ('Kiran', 'Sharma', 'kiran_ops', 'kiran.sharma@opsrescue.com', '+919812345679',
        'AQAAAAIAAYagAAAAEG14Y0ZhHgnfgUmKrb4qg4d2c9z4rmUN2q63AJaJ3ASfA8K583JXh0TpZL6l16CFyw==', 'Operations User');
SET @usr_id = (SELECT id FROM users WHERE username = 'kiran_ops' LIMIT 1);

INSERT IGNORE INTO operations_user_profiles (user_id, employee_id, department, branch_location, designation)
VALUES (@usr_id, 'EMP-OU-402', 'Incident Triage', 'BLR South Cross-Dock', 'Triage Lead');

-- 3. Insert Delivery Partner (idempotent)
INSERT IGNORE INTO users (firstname, lastname, username, email, phone_number, password, role)
VALUES ('Murugan', 'D', 'driver_murugan', 'murugan@transexpress.com', '+919812345680',
        'AQAAAAIAAYagAAAAEG14Y0ZhHgnfgUmKrb4qg4d2c9z4rmUN2q63AJaJ3ASfA8K583JXh0TpZL6l16CFyw==', 'Delivery Partner');
SET @drv_id = (SELECT id FROM users WHERE username = 'driver_murugan' LIMIT 1);

INSERT IGNORE INTO delivery_partner_profiles (user_id, partner_id, company_name, vehicle_number, operating_location)
VALUES (@drv_id, 'PARTNER-TRK-882', 'TransExpress Logistics', 'TRK-882 (Reefer)', 'NH-48 Corridor');

-- 4. Verify Unified Output
SELECT
    u.id AS user_id,
    CONCAT(u.firstname, ' ', u.lastname) AS full_name,
    u.username,
    u.email,
    u.role,
    COALESCE(omp.employee_id, oup.employee_id, 'N/A') AS emp_id,
    COALESCE(dpp.partner_id, 'N/A') AS partner_id,
    COALESCE(dpp.vehicle_number, 'N/A') AS vehicle
FROM users u
LEFT JOIN operations_manager_profiles omp ON u.id = omp.user_id
LEFT JOIN operations_user_profiles oup ON u.id = oup.user_id
LEFT JOIN delivery_partner_profiles dpp ON u.id = dpp.user_id;

SELECT
    sla.incident_id,
    sla.shipment_id,
    sla.route,
    CONCAT(sla.breach_probability, '%') AS risk_probability,
    sla.projected_delay,
    CONCAT(sla.time_to_sla_breach_minutes, ' mins') AS remaining_buffer,
    CONCAT('₹', FORMAT(sla.financial_exposure, 2)) AS revenue_at_risk,
    rec.strategy_id,
    rec.title AS strategy_title,
    rec.category_tag AS strategy_type,
    rec.predicted_delivery_time,
    CONCAT('₹', FORMAT(rec.estimated_outlay, 2)) AS outlay_cost,
    CONCAT(rec.sla_success_probability, '%') AS success_chance,
    CASE WHEN rec.is_recommended = 1 THEN 'YES (Recommended)' ELSE 'NO' END AS is_recommended,
    rec.required_approval_tier
FROM `sla_risk_assessments` sla
INNER JOIN `simulation_strategies` rec
    ON sla.incident_id = rec.incident_id
WHERE sla.incident_id = 'INC-1001'
ORDER BY rec.is_recommended DESC, rec.sla_success_probability DESC;
