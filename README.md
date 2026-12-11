<div align="center">
 
# OpsRescue
 
**Real-Time Enterprise Operations Intelligence & Intervention Platform**
 
Detect disruptions, quantify their impact, recommend the best recovery, and measure the outcome.
 
![.NET 8](https://img.shields.io/badge/.NET-8.0-512BD4?logo=dotnet&logoColor=white)
![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Vite-3178C6?logo=typescript&logoColor=white)
![MySQL 8.0](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
 
</div>
 
---
 
## Table of Contents
 
- [Overview](#overview)
- [Workflow](#workflow)
- [Architecture](#architecture)
- [Repository Structure](#repository-structure)
- [API Areas](#api-areas)
- [User Roles and Role Dashboards](#user-roles-and-role-dashboards)
- [Live Delivery Map](#live-delivery-map)
- [Technology Choices](#technology-choices)
- [Prerequisites](#prerequisites)
- [Database Setup](#database-setup)
- [Local Development](#local-development)
- [Build and Test](#build-and-test)
- [Docker Compose Deployment](#docker-compose-deployment)
- [Cloud Deployment (Vercel and Render)](#cloud-deployment-vercel-and-render)
- [Security and Deployment Rules](#security-and-deployment-rules)
- [Team](#team)
---
 
## Overview
 
OpsRescue is a real-time enterprise operations intelligence and intervention platform. It combines:
 
- an **ASP.NET Core (.NET 8) Web API**
- a **React 18 and TypeScript** frontend built with Vite
- a **MySQL 8.0** database
- **SignalR** real-time notifications
- optional **RabbitMQ** messaging
- optional **Redis** caching
- an advisory **LLM** integration
 
> **Design principle:** Operational decisions remain deterministic and rule-driven. LLM responses are advisory only and must never be used as the source of approval, execution, or safety decisions.
 
## Workflow
 
```
Detect → Analyze → Assess risk → Simulate → Recommend → Approve → Execute → Track outcome
```
 
## Architecture
 
```mermaid
flowchart LR
    UI[React + TypeScript<br/>Vite / Nginx] -->|/api| API[ASP.NET Core 8<br/>Web API]
    UI <-->|/hubs WebSocket| HUB[SignalR]
    API --- HUB
    API --> DB[(MySQL 8.0)]
    API -.->|optional| MQ[[RabbitMQ]]
    API -.->|optional| REDIS[(Redis)]
    API -.->|advisory only| LLM[LLM API]
```
 
## Repository Structure
 
```
.
├── Controllers/                  ASP.NET Core API controllers
├── DTOs/                         Request and response data contracts
├── Data/                         EF Core DbContext and database access
├── Interface/                    Service and repository abstractions
├── Repository/                   Data access layer
├── Services/                     Authentication, policy, simulation, risk, and integration services
├── Hubs/                         SignalR hubs
├── Middleware/                   Custom ASP.NET Core middleware
├── Models/                       Domain and persistence models
├── Properties/                   Launch profiles
├── database/
│   ├── migrations/               Ordered MySQL schema scripts
│   └── seeds/                    Demo and test data scripts
├── OpsRescue.Tests/              xUnit tests
├── OpsRescue-Frontend/frontend/  React, TypeScript, and Vite application
├── docker/mysql/                 Custom MySQL image definition
├── docker/mysql-init/            MySQL first-initialization script
├── Program.cs                    Application startup and configuration
├── appsettings.json              Application configuration
├── OpsRescue.csproj              Backend project file
├── OpsRescue.slnx                Solution file
├── nuget.config                  NuGet package source
├── Login&Reg.http                Sample authentication requests
├── DATABASE_SETUP_PROMPT.md      Teammate database setup checklist
├── Dockerfile                    Backend container image
├── .dockerignore                 Docker build exclusions
├── docker-compose.yml            MySQL, RabbitMQ, Redis, backend, and frontend stack
└── .env.example                  Production configuration template
```
 
## API Areas
 
The backend exposes endpoints for authentication, role dashboards, events, incidents, impact analysis, SLA risk, simulation, policy and approval, governed execution, trust scores, and SignalR updates. The controllers live in `Controllers/`:
 
| Controller | Area |
|---|---|
| `AuthController` | Authentication |
| `DashboardController` | Role dashboards |
| `ControlTowerController` | Control tower |
| `EventsController` | Events |
| `IncidentsController` | Incidents |
| `ImpactController` | Impact analysis |
| `SlaRiskController` | SLA risk |
| `SimulationController` | Recovery simulation |
| `PolicyController` | Policy and approval |
| `ExecutionController` | Governed execution |
| `TrustScoreController` | Trust scores |
| `ProfileController` | User profiles |
 
**Health endpoint:** `GET /health` is anonymous. It returns HTTP `200` with `{"status":"Healthy","database":"Available"}` only when the backend can reach MySQL. A database failure returns HTTP `503`.
 
## User Roles and Role Dashboards
 
OpsRescue has four application roles. After sign-in, the user is redirected to the dashboard that matches the role in their JWT. The frontend protects the role dashboard routes, and the backend applies role-based authorization to the dashboard and operational API endpoints.
 
| Role | Main responsibility | Role dashboard | Workspace access |
|---|---|---|---|
| **Admin** | Manage platform-level visibility and user administration. | Total users, administrator count, Operations Manager count, Operations User count, Delivery Partner count, and the five most recently registered users. | Control Tower, Live Delivery Map, Event & Exception Detection, Incident Management, and all six integration modules. |
| **Operations Manager** | Supervise operations for an assigned branch or location. | Employee ID, department, branch, designation, branch Operations User count, Delivery Partner count in the location, and branch team members. | Review and triage events, investigate incidents, use Control Tower and Live Delivery Map, and work with the six integration modules. |
| **Operations User** | Perform operational monitoring and incident triage within the assigned branch. | Employee ID, department, branch, designation, colleagues in the branch, and the branch managers. | Review and triage events, investigate incidents, use Control Tower and Live Delivery Map, and work with the six integration modules. |
| **Delivery Partner** | View their own delivery-partner identity and operating details. | Partner ID, company, assigned vehicle, operating location, active status, phone number, and peer count in the operating location. | Restricted partner workspace. Control Tower administration, incident and event operations, policy tools, integration modules, and dispatch controls are not shown or available in the frontend. |
 
**Registration.** Self-service registration allows Operations Manager, Operations User, and Delivery Partner accounts. Admin accounts are not created through ordinary public registration. The protected admin bootstrap process is described in [`DATABASE_SETUP_PROMPT.md`](DATABASE_SETUP_PROMPT.md) and must be disabled after use.
 
**Dashboard routes and API endpoints**
 
| Frontend route | API endpoint | Required role |
|---|---|---|
| `/dashboard/admin` | `GET /api/Dashboard/admin` | Admin |
| `/dashboard/operations-manager` | `GET /api/Dashboard/operations-manager` | Operations Manager |
| `/dashboard/operations-user` | `GET /api/Dashboard/operations-user` | Operations User |
| `/dashboard/delivery-partner` | `GET /api/Dashboard/delivery-partner` | Delivery Partner |
 
The Admin dashboard is platform-wide. The other three dashboards use the signed-in user's own profile and location data, so a user cannot request another user's role dashboard by changing the URL.
 
## Live Delivery Map
 
The Live Delivery Map is an operations-only workspace, available to Admin, Operations Manager, and Operations User accounts. It is implemented in `OpsRescue-Frontend/frontend/src/pages/LiveDeliveryMap.tsx` and loads telemetry from `GET /api/ControlTower/live-map`.
 
**What it shows**
 
- Monitored shipment corridors with incident and shipment identifiers and route labels
- Severity, incident status, SLA buffer, current coordinates, and active recovery units
- Summary cards for tracked deliveries, critical P1 alerts, in-flight recoveries, and the last telemetry synchronization time
 
**What users can do**
 
- Filter by all corridors, critical P1 alerts, in-recovery deliveries, or deliveries that need action
- Select a shipment to focus the map and open its related operational module
- Center the view on India and switch between light and dark basemaps
- Manually synchronize the feed. SignalR refresh events also trigger a new map-data request, so the map updates when backend operational data changes.
 
> The map is an operational monitoring view, not a replacement for authorization or dispatch policy. Incident status changes, approvals, and recovery execution remain controlled by backend role checks and deterministic policy rules.
 
## Technology Choices
 
| Layer | Technologies |
|---|---|
| **Backend** | .NET 8 (`net8.0`), ASP.NET Core Web API, Entity Framework Core with `Pomelo.EntityFrameworkCore.MySql`, JWT bearer authentication, SignalR, Swagger, `RabbitMQ.Client`, StackExchange Redis |
| **Frontend** | React 18, React Router 6, TypeScript, Vite, MapLibre GL, Lucide React, Microsoft SignalR client |
| **API style** | REST APIs, real-time updates over SignalR |
| **Database** | MySQL 8.0 |
| **Containers** | .NET 8 ASP.NET runtime image, Node 22 Alpine (frontend build), Nginx Alpine (frontend hosting) |
| **Testing** | xUnit |
| **Version control** | Git, GitHub |
| **Cloud (planned)** | AWS |
 
> **Notes**
> - The project uses **MySQL 8.0**. The team moved to MySQL from SQL Server, and the repository does not use Microsoft SQL Server.
> - **AWS hosting is planned.** The team will host on AWS after the final database modifications and the additional data are in place. AWS-specific infrastructure is not yet defined in this repository. Docker Compose is the current packaging and local deployment path, and AWS deployment will require an external container and secret-management setup.
> - **RabbitMQ and Redis** are part of the platform's architecture. "Optional" means the backend keeps running with fallback behavior if either is not configured; it does not mean they can be swapped for another technology. In the Docker Compose stack both are included and health-checked, and backend startup waits for them, so they are effectively required for the full deployment.
 
## Prerequisites
 
- .NET 8 SDK
- Node.js and npm compatible with the frontend package lock
- MySQL 8.0 and the MySQL client
- Docker Desktop (for the Compose deployment)
- Optional: RabbitMQ and Redis, to test those integrations locally
 
The repository contains `nuget.config`, which points to the public NuGet source. Do not commit local NuGet caches, build output, credentials, or `.env` files.
 
## Database Setup
 
The application uses the `opsrescue` schema by default. Use one schema consistently for the SQL scripts and the backend connection string.
 
**1. Create the database** with UTF-8 support:
 
```sql
CREATE DATABASE IF NOT EXISTS opsrescue
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```
 
**2. Review the migrations**, which are applied in lexical order:
 
| Script | Purpose |
|---|---|
| `000_create_least_privilege_users.sql` | Bootstrap database users (see warning below) |
| `001_update_users_table.sql` | Users table update |
| `002_create_profile_tables.sql` | Profile tables |
| `003_role_integrity_triggers.sql` | Role integrity triggers |
| `004_create_incident_intelligence_tables.sql` | Incident intelligence tables |
| `005_create_day2_tables.sql` | Day 2 tables |
| `006_create_events_table.sql` | Events table |
 
> ⚠️ `000_create_least_privilege_users.sql` contains password placeholders and **must not be executed unchanged** in a real deployment. Replace those values through a protected secret-management process, or provision equivalent users and grants separately. The normal Compose runtime account is configured through `MYSQL_USER` and `MYSQL_PASSWORD` in `.env`.
 
**3. Apply migrations, then seeds**, from PowerShell against the selected database (migration `000` is excluded from the loop for the reason above):
 
```powershell
$databaseName = "opsrescue"
 
Get-ChildItem .\database\migrations\*.sql | Where-Object Name -ne '000_create_least_privilege_users.sql' | Sort-Object Name | ForEach-Object {
  Get-Content $_.FullName -Raw | mysql -h 127.0.0.1 -P 3306 -u root -p $databaseName
}
 
Get-ChildItem .\database\seeds\*.sql | Sort-Object Name | ForEach-Object {
  Get-Content $_.FullName -Raw | mysql -h 127.0.0.1 -P 3306 -u root -p $databaseName
}
```
 
> ⚠️ The operational and Day 2 seed files contain `TRUNCATE TABLE` statements. Use them only for a new development or demonstration database, never against a populated production database. `test_seed_data.sql` is opt-in test data and should not be used with production credentials.
 
For the teammate database checklist, see [`DATABASE_SETUP_PROMPT.md`](DATABASE_SETUP_PROMPT.md).
 
## Local Development
 
### Backend configuration
 
The backend reads the database connection from `DB_Connect` first, then from `ConnectionStrings:DefaultConnection`. JWT settings can come from environment variables or configuration.
 
- A production JWT key must contain **at least 32 UTF-8 bytes**.
- Production CORS origins are **required**.
 
Example PowerShell configuration:
 
```powershell
$env:DB_Connect = "Server=127.0.0.1;Port=3306;Database=opsrescue;User ID=opsrescue;Password=YOUR_PASSWORD;"
$env:JWT_KEY = "REPLACE_WITH_AT_LEAST_32_RANDOM_UTF8_BYTES"
$env:Jwt__Issuer = "OpsRescueAPI"
$env:Jwt__Audience = "OpsRescueClient"
$env:ASPNETCORE_ENVIRONMENT = "Development"
```
 
The HTTPS launch profile uses `https://localhost:7269` and `http://localhost:5067`. The local HTTP profile is for development only. In production, terminate TLS in front of the frontend or the external reverse proxy, and forward the original scheme headers.
 
### Frontend
 
```powershell
Set-Location .\OpsRescue-Frontend\frontend
npm install
npm run dev
```
 
The frontend listens on `http://localhost:5173`. Vite proxies `/api` and WebSocket-enabled `/hubs` requests to `https://localhost:7269` by default. Override the target with:
 
```powershell
$env:VITE_DEV_API_PROXY_TARGET = "https://localhost:7269"
```
 
| Variable | Purpose |
|---|---|
| `VITE_DEV_API_PROXY_TARGET` | Backend origin for the local Vite proxy. |
| `VITE_API_BASE_URL` | Set only when the API is hosted at a different base URL. The client uses same-origin `/api` by default. |
| `VITE_ENABLE_DEMO_FALLBACK` | Set to `true` only when intentionally using demo fallback data. Leave unset or `false` for live API testing. |
 
## Build and Test
 
**Frontend** (from `OpsRescue-Frontend/frontend`):
 
```powershell
npm run check
npm run build
```
 
**Backend** (from the repository root):
 
```powershell
dotnet restore .\OpsRescue.csproj --configfile .\nuget.config
dotnet build .\OpsRescue.csproj
dotnet test .\OpsRescue.Tests\OpsRescue.Tests.csproj
```
 
The test project contains six xUnit cases covering JWT role claims, incident persistence, audit data, and policy approval thresholds. Tests use EF Core InMemory where appropriate and do not replace the production MySQL provider.
 
## Docker Compose Deployment
 
**1. Create the environment file.** Copy the production template and replace every placeholder with values from a protected secret manager:
 
```powershell
Copy-Item .env.example .env
```
 
Required secret values:
 
| Variable | Notes |
|---|---|
| `MYSQL_ROOT_PASSWORD` | MySQL root password |
| `MYSQL_PASSWORD` | Password for the runtime database user |
| `RABBITMQ_USERNAME` | Use a non-guest account |
| `RABBITMQ_PASSWORD` | RabbitMQ password |
| `REDIS_PASSWORD` | Redis authentication password |
| `JWT_KEY` | At least 32 random UTF-8 bytes |
| `CORS_ALLOWED_ORIGINS` | Public HTTPS origin used by the browser |
 
Never commit the resulting `.env` file.
 
**2. Start the stack:**
 
```powershell
docker compose config
docker compose up -d --build
docker compose ps
```
 
**Stack components**
 
| Service | Details |
|---|---|
| MySQL | MySQL 8-compatible image built from `docker/mysql/Dockerfile` |
| RabbitMQ | RabbitMQ 3 Management Alpine |
| Redis | Redis 7 Alpine with password authentication |
| Backend | ASP.NET Core on private container port `8080` |
| Frontend | Nginx on container port `80`, published on host port `${FRONTEND_PORT:-5173}` |
 
**Runtime behavior**
 
- Only the frontend publishes a host port. Nginx proxies `/api` and `/hubs` to the private backend service.
- Backend startup is health-gated on MySQL, RabbitMQ, and Redis.
- Health checks: backend `http://localhost:8080/health`, frontend `/healthz`.
- The default Compose network is the private `172.28.0.0/16` network.
- Terminate TLS at an external reverse proxy or load balancer in front of the published frontend port.
 
**Database initialization** runs from `docker/mysql-init/01-opsrescue-init.sh` when the named `mysql_data` volume is initialized. Existing volumes are not reinitialized automatically. To recreate a development database, use the following **destructive** commands only when you intend to lose the stored data:
 
```powershell
docker compose down -v
docker compose up -d --build
```
 
## Cloud Deployment (Vercel and Render)
 
The hosted deployment runs the frontend on **Vercel**, the API on **Render**, and the database on a **managed MySQL 8.0** service.
 
```mermaid
flowchart LR
    U[Browser] --> V["Vercel<br/>React + Vite frontend<br/>ops-rescue.vercel.app"]
    V -->|"HTTPS REST /api"| R["Render web service<br/>ASP.NET Core 8 API<br/>opsrescue-api.onrender.com"]
    V <-->|"WebSocket / SignalR /hubs"| R
    R -->|"MySQL over TLS/SSL"| D[("Managed MySQL 8.0<br/>defaultdb")]
```
 
### 1. Frontend (Vercel)
 
Set this in **Vercel Project Settings → Environment Variables**:
 
```env
VITE_API_BASE_URL=https://opsrescue-api.onrender.com/api
```
 
The frontend derives the SignalR hub address from `VITE_API_BASE_URL` (it removes `/api` and adds `/hubs/controltower`), so no separate hub variable is needed. `vercel.json` rewrites every route to `index.html` so deep links and page refreshes work.
 
### 2. Backend (Render)
 
Set these in the Render service's **Environment** settings. Store every value as a secret and never commit them:
 
| Variable | Value |
|---|---|
| `DB_Connect` | Connection string for the managed MySQL database, with TLS/SSL enabled |
| `JWT_KEY` | Random secret of at least 32 UTF-8 bytes |
| `Jwt__Issuer` | `OpsRescueAPI` |
| `Jwt__Audience` | `OpsRescueClient` |
| `CORS_ALLOWED_ORIGINS` | The Vercel origin, for example `https://ops-rescue.vercel.app` |
| `ASPNETCORE_ENVIRONMENT` | `Production` |
 
### 3. Database
 
Apply migrations `001` to `006` in order, then the seed you need, against the hosted database (named `defaultdb` here), using the same commands as in [Database Setup](#database-setup). The demo seeds contain `TRUNCATE TABLE`, so never re-run them on a database that holds real data.
 
### 4. Verify the deployment
 
- `GET https://opsrescue-api.onrender.com/health` returns `200` with `"database":"Available"`.
- Sign in from the Vercel site. The header should show **API connected**.
- The Live Delivery Map and Control Tower update without a page refresh, which confirms SignalR is connected.
 
## Security and Deployment Rules
 
- Never commit `.env`, passwords, JWT keys, certificates, or private keys.
- Do not use the sample or test seed passwords in production.
- Do not run destructive seed scripts against a populated database.
- Use non-guest RabbitMQ credentials and Redis authentication in deployments.
- Keep LLM output advisory. Approval and execution must remain controlled by backend policy and authorization rules.
- Use HTTPS for browser-facing production traffic.
- Review `git diff --check`, `git status --short`, and `docker compose config` before committing deployment changes.
  
## Team

**Thread Titans**

| Member | Role | Modules |
| :--- | :--- | :--- |
| **Ramya R** | Backend & Full-Stack Integration: ASP.NET Core Web API, RabbitMQ, SignalR, MapLibre | **2. Impact Analysis / Impact Graph:** finds affected shipments, orders, customers, and revenue at risk.<br>**3. SLA Risk Engine:** calculates SLA breach probability, time to breach, and financial exposure.<br>**4. Recovery Simulator:** compares recovery options, including "Do Nothing", on cost, time, and SLA success, and recommends the best one.<br>**Role-Based Dashboards & Live Delivery Map:** role-specific workspace views (`Admin`, `Operations Manager`, `Operations User`, `Delivery Partner`) and real-time shipment/route tracking (`LiveDeliveryMap`). |
| **Lavanya S** | Frontend: React, TypeScript | **1. Event & Exception Detection:** screen listing detected disruptions with their severity.<br>**7. Incident Management:** incident list, status, timeline, and history.<br>**8. Real-Time Control Tower:** live dashboard of incidents, SLA risks, approvals, and recovery progress. |
| **Sethukkarasi C** | Database: MySQL 8.0, EF Core, Redis | **5. Policy & Approval Engine:** checks each action against business rules and decides the approval needed.<br>**6. Governed Recovery Execution:** runs the approved action with retry, failure handling, and a next-best option.<br>**9. Accountability & Trust Score:** compares predicted and actual results to measure how reliable each recommendation was. |

**Common to all three:** system architecture, documentation, and testing.
 
