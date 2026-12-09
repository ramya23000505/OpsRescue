# Prompt for teammate: OpsRescue database setup and verification

Please prepare and verify the MySQL database for the OpsRescue ASP.NET Core backend.

## Problem found

The backend health endpoint returns HTTP 503 when it cannot connect to MySQL. The SQL files previously used the hard-coded schema name `authpractice`, while the backend connection string is configured separately. This can result in the API connecting to one schema while migrations and seed data are installed in another.

Use one schema name consistently. The recommended local schema is `opsrescue`.

## Required information

Confirm these values without committing passwords or secrets to Git:

- MySQL host and port, normally `127.0.0.1:3306`
- Schema name: `opsrescue`
- MySQL username
- MySQL password, supplied through a protected secret source
- ASP.NET `JWT_KEY`, at least 32 UTF-8 bytes

## Database preparation

1. Verify that MySQL is running and reachable on port 3306.
2. Create the schema with UTF-8 support:

```sql
CREATE DATABASE IF NOT EXISTS opsrescue
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

3. Run the SQL files in this order, using the same `opsrescue` schema:

```text
database/migrations/001_update_users_table.sql
database/migrations/002_create_profile_tables.sql
database/migrations/003_role_integrity_triggers.sql
database/migrations/004_create_incident_intelligence_tables.sql
database/migrations/005_create_day2_tables.sql
database/migrations/006_create_events_table.sql
```

4. Load seed data only if demo data is wanted:

```text
database/seeds/002_seed_operational_intelligence.sql
database/seeds/003_seed_day2_data.sql
database/seeds/004_seed_events.sql
```

5. `database/seeds/test_seed_data.sql` creates demo non-admin accounts. Do not use its demo password in production.

## Backend connection

Set the backend connection to the same schema. Example PowerShell command with placeholders:

```powershell
$env:DB_Connect = "Server=127.0.0.1;Port=3306;Database=opsrescue;User ID=YOUR_USER;Password=YOUR_PASSWORD;"
$env:JWT_KEY = "REPLACE_WITH_A_RANDOM_SECRET_OF_AT_LEAST_32_CHARACTERS"
$env:ASPNETCORE_ENVIRONMENT = "Development"
```

Never commit the actual password or JWT key.

## Verification queries

Run these queries after the scripts complete:

```sql
USE opsrescue;
SHOW TABLES;
SELECT COUNT(*) AS user_count FROM users;
SELECT role, COUNT(*) AS count_by_role FROM users GROUP BY role;
SELECT COUNT(*) AS incidents_count FROM incidents;
SELECT COUNT(*) AS events_count FROM operational_events;
```

Confirm that the expected tables exist and that profile rows match their user roles:

```sql
SELECT u.id, u.username, u.role,
       omp.user_id AS manager_profile,
       oup.user_id AS operations_profile,
       dpp.user_id AS partner_profile
FROM users u
LEFT JOIN operations_manager_profiles omp ON omp.user_id = u.id
LEFT JOIN operations_user_profiles oup ON oup.user_id = u.id
LEFT JOIN delivery_partner_profiles dpp ON dpp.user_id = u.id;
```

## Application verification

Start exactly one backend process, then run:

```powershell
curl.exe -k -i https://localhost:7269/health
```

Expected result when the schema is reachable:

```json
{"status":"Healthy","database":"Available"}
```

If the response is 503, check the backend log for the underlying MySQL exception and verify the schema, user permissions, port, and password. If the dashboard returns 403, verify that the logged-in account role exactly matches the dashboard endpoint role (`Admin`, `Operations Manager`, `Operations User`, or `Delivery Partner`) and clear any stale browser JWT.

## Admin account

Do not insert a plain-text password into SQL. Provision the first admin through the protected one-time backend bootstrap flow, with `OPSRESCUE_ENABLE_ADMIN_BOOTSTRAP=true` only for that command, then disable the flag immediately afterward.
