# OpsRescue

OpsRescue is a .NET 8 ASP.NET Core operations intelligence platform backed by MySQL 8.0 (`opsrescue`) and a React/Vite frontend.

## Database setup

The backend uses Pomelo Entity Framework Core for MySQL. Configure the connection string with PowerShell:

```powershell
$env:DB_Connect = "Server=127.0.0.1;Port=3306;Database=opsrescue;User=opsrescue_app;Password=your_password;"
$databaseName = "opsrescue"
mysql -h localhost -P 3306 -u root -p -e "CREATE DATABASE IF NOT EXISTS $databaseName CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

`000_create_least_privilege_users.sql` is a special bootstrap for the default `opsrescue` schema and contains password placeholders. Do not run it unchanged; replace the placeholders from a secure secret store, or provision equivalent least-privilege users and grants separately. For a different target schema, adapt that bootstrap's schema and grants. Migrations `001`–`006` and the seed files do not issue a fixed `USE` statement; the database passed to the MySQL client determines their target. Apply migrations in lexical order before any seeds:

```powershell
Get-ChildItem .\database\migrations\*.sql | Where-Object Name -ne '000_create_least_privilege_users.sql' | Sort-Object Name | ForEach-Object {
  Get-Content $_.FullName -Raw | mysql -h localhost -P 3306 -u root -p $databaseName
}

Get-ChildItem .\database\seeds\*.sql | Sort-Object Name | ForEach-Object {
  Get-Content $_.FullName -Raw | mysql -h localhost -P 3306 -u root -p $databaseName
}
```

The development/demo seeds `002_seed_operational_intelligence.sql` and `003_seed_day2_data.sql` contain `TRUNCATE TABLE` statements; do not run them against production or other populated databases. `test_seed_data.sql` is default-off: to opt in for a local test, open one MySQL session against the selected database, run `SET @opsrescue_enable_test_seed = 1;`, then `SOURCE database/seeds/test_seed_data.sql;`. Docker Compose runs migrations before seeds through `docker/mysql-init/01-opsrescue-init.sh` on first initialization of the MySQL volume; the test seed guard remains disabled unless that same seed session explicitly sets the opt-in variable.

## Frontend development configuration

The API client uses same-origin `/api` by default. For local Vite proxying, set `VITE_DEV_API_PROXY_TARGET` to the backend origin (default `https://localhost:7269`); for a direct or hosted API, set `VITE_API_BASE_URL` to the API base URL. Keep `VITE_ENABLE_DEMO_FALLBACK` unset or `false` for live testing; set it to `true` only when intentionally using the demo workspace. The Vite proxy forwards `/api` and WebSocket-enabled `/hubs` requests, while Nginx keeps the SPA fallback for client routes.

## Backend and frontend

```powershell
dotnet restore
dotnet build .\OpsRescue.csproj
dotnet test .\OpsRescue.Tests\OpsRescue.Tests.csproj

Set-Location .\OpsRescue-Frontend\frontend
npm install
npm run build
```

The optional RabbitMQ, Redis, and external LLM integrations degrade gracefully when their configuration is absent. LLM summaries are advisory only; operational policy and recovery decisions remain deterministic and rule-driven.

## Production deployment with Docker Compose

Copy the root environment template and replace every placeholder with a secret from the deployment secret manager:

```powershell
Copy-Item .env.example .env
```

Set `CORS_ALLOWED_ORIGINS` to the public HTTPS origin of the frontend. Keep `.env` outside version control. Start the stack with:

```powershell
docker compose up -d --build
docker compose ps
```

The frontend is the public service. It proxies `/api` and `/hubs` to the backend. Put TLS termination in front of the frontend and preserve the original `X-Forwarded-Proto` header. The backend health endpoint is `GET /health`; it returns `200` only when MySQL is reachable. The MySQL migrations and seeds run only when the named `mysql_data` volume is initialized for the first time.
