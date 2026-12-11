# OpsRescue production recovery

## Current diagnosis

The Render health endpoint is reachable and reports database connectivity. The browser failure has two layers: the Vercel origin was not receiving a CORS allow header, and the deployed API returned an opaque 500 for event/rule requests. The API source now registers `IDetectionRuleService`, keeps event/rule custom mapping after EF materialization, and returns a structured production error with a trace ID.

The preferred Render CORS setting is:

```text
CORS_ALLOWED_ORIGINS=https://ops-rescue.vercel.app
```

The backend also contains a narrowly scoped fallback for the current Vercel origin when the environment variable is absent. Explicit Render configuration remains the recommended setting.

## Render environment checklist

Configure these names in the Render backend service. Secret values must be entered through Render's secret environment UI and must not be committed or pasted into chat:

```text
DB_Connect
JWT_KEY
Jwt__Issuer=OpsRescueAPI
Jwt__Audience=OpsRescueClient
CORS_ALLOWED_ORIGINS=https://ops-rescue.vercel.app
ASPNETCORE_ENVIRONMENT=Production
```

If Redis or RabbitMQ is enabled, configure their connection variables as well. The application falls back to in-memory cache when Redis is not configured, and messaging failures are non-blocking for event reads.

## Database order

Run the existing schema migrations against the already-selected Raff Cloud `defaultdb` schema in dependency order. Do not edit the old scripts to add `CREATE DATABASE` or `USE` statements for managed deployment. Apply the new managed-compatible approval and seed migrations last:

```text
002_create_profile_tables.sql
003_role_integrity_triggers.sql
004_create_incident_intelligence_tables.sql
005_create_day2_tables.sql
006_create_events_table.sql
007_create_detection_rules_table.sql
008_add_incident_origin_event.sql
009_add_user_approval_status.sql
010_seed_opsrescue_demo_data.sql
```

Migration `010_seed_opsrescue_demo_data.sql` uses stable identifiers and `NOT EXISTS` guards. It seeds operational events, editable detection rules, incidents, blast radius, exposure dossiers, graph nodes and edges, timeline events, SLA risk, trends, factors, shipment context, simulations, strategies, recovery execution, approval logs, trust scores, and a non-secret approved demo delivery-partner profile.

The demo account is intentionally created with a disabled placeholder password and must not be used as a production credential. Replace or remove it after validating the UI.

## Verification sequence after deployment

These checks must be executed after the Render backend and Vercel frontend are redeployed. A successful `/health` response alone does not verify application tables or authenticated routes.

```powershell
$api = 'https://opsrescue-api.onrender.com'
$origin = 'https://ops-rescue.vercel.app'

Invoke-WebRequest "$api/health" -Headers @{ Origin = $origin } -UseBasicParsing
Invoke-WebRequest "$api/api/auth/roles/fields" -Headers @{ Origin = $origin } -UseBasicParsing
```

For authenticated endpoints, supply a locally stored token without printing it:

```powershell
$token = (Get-Content "$env:USERPROFILE\opsrescue-token.txt" -Raw).Trim()
$headers = @{ Authorization = "Bearer $token"; Origin = $origin }

foreach ($path in @(
  '/api/events',
  '/api/events/rules',
  '/api/incidents',
  '/api/controltower',
  '/api/slarisk',
  '/api/livemap'
)) {
  try {
    $response = Invoke-WebRequest "$api$path" -Headers $headers -UseBasicParsing
    "{0} {1}" -f $response.StatusCode, $path
  } catch {
    "FAILED {0}: {1}" -f $path, $_.Exception.Message
  }
}
```

The exact controller paths for dashboard modules should be confirmed from the deployed OpenAPI surface or route declarations before using the smoke loop. Do not report an endpoint as passing unless its response was observed after redeployment.

## Registration approval acceptance test

1. Submit one self-service registration for each of Operations Manager, Operations User, and Delivery Partner.
2. Confirm `POST /api/Auth/register` returns HTTP 202, `approvalStatus=Pending`, an empty token, and no browser session.
3. Confirm login returns HTTP 403 with the pending message.
4. Sign in as `ramya.admin@opsrescue.com` using the locally held credential.
5. Confirm the Admin queue lists the three requests and profile metadata.
6. Approve one request and reject another.
7. Confirm the approved account can sign in and receives a JWT; confirm the rejected account receives HTTP 403 with the rejection message.
8. Confirm the Admin queue updates immediately and the database records `reviewed_by` and `reviewed_at`.
