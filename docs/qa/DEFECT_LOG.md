# OpsRescue defect log

Branch: `qa/enterprise-hardening`  
Audit rule: existing staged, unstaged, and untracked work was preserved.

## Finding register

| ID | Area | Finding / risk | Evidence or verification target | Status |
|---|---|---|---|---|
| DEF-01 | Authentication | Historical JWT material was committed and must be considered compromised. | Commit `40f69e27cc3a`; value intentionally omitted. Rotate current and previous keys. | Executed-Fail |
| DEF-02 | RBAC | Runtime role coverage is not proven by the current environment. | Controllers use role policies, but no role credentials are available. | Not executed (reason: role credentials absent) |
| DEF-03 | Control Tower and SignalR | Real-time behavior depends on unavailable app, database, and broker services. | Hub broadcasts are present in event paths; integration runtime is unavailable. | Not executed (reason: services unavailable) |
| DEF-04 | Live Delivery Map | Frontend runtime and accessibility behavior lack a completed automated run. | npm/Playwright could not start in the isolated copy. | Not executed (reason: PowerShell execution policy blocked npm) |
| DEF-05 | Events and detection rules | Detection precedence and paused-rule fallback need regression protection. | `DetectionRuleService` has active-rule severity escalation and paused fallback branches. The user-run local suite included both new detection-rule facts. | Executed-Pass (user-run, local) |
| DEF-06 | Incident management | Event/incident pairing and escalation idempotency need database-backed verification. | `IncidentService.CreateIncidentAsync` links an event and creates operational records. | Not executed (reason: restore blocked) |
| DEF-07 | Impact analysis | Blast-radius and exposure aggregates need persistence verification. | Incident creation builds graph, blast, and exposure records. | Not executed (reason: restore blocked) |
| DEF-08 | SLA risk analysis | P1/P2 thresholds and trend point calculations need boundary tests. | Severity-dependent risk values are implemented in `IncidentService`. | Not executed (reason: restore blocked) |
| DEF-09 | Recovery simulator | Recommendation and alternate strategy ordering need API-level assertions. | Strategies are generated during incident creation. | Not executed (reason: restore blocked) |
| DEF-10 | Policy thresholds | Approval-tier enforcement needs authenticated boundary tests. | Required approval tiers are emitted with strategies, but runtime authorization was not exercised. | Not executed (reason: credentials and API unavailable) |
| DEF-11 | Recovery execution | Dispatch and execution transitions need broker/database integration tests. | Hosted RabbitMQ services are registered in startup. | Not executed (reason: broker unavailable) |
| DEF-12 | Accountability | Approval actor and trust-score linkage need authenticated audit assertions. | Approval and trust-score relations are modeled; runtime not exercised. | Not executed (reason: credentials and API unavailable) |
| DEF-13 | MySQL migrations/seeds | Migration ordering and least-privilege behavior need a real MySQL run. | Migration and seed files are present, but Docker/MySQL was unavailable. | Not executed (reason: Docker approval required) |
| DEF-14 | Backend configuration | Local SDK initialization and package file access were blocked in the restricted shell; the user resolved the process lock locally. | User-run `dotnet test .\\OpsRescue.Tests\\OpsRescue.Tests.csproj` completed with 8 passed tests. | Executed-Pass (user-run, local); restricted-shell reproduction remains Executed-Fail |
| DEF-17 | EF Core package alignment | Build emitted MSB3277 because EF Core Relational 8.0.2 came through Pomelo while the application uses 8.0.11 packages. | Added a direct `Microsoft.EntityFrameworkCore.Relational` 8.0.11 reference. | Not executed (reason: user must run the verification command locally) |
| DEF-15 | Docker/deployment | Container validation is pending explicit Docker permission. | Proposed command: `docker run --rm -v "${PWD}:/src" -w /src mcr.microsoft.com/dotnet/sdk:8.0 pwsh -Command "dotnet restore --configfile nuget.config && dotnet build --no-restore && dotnet test --no-build"`. | Not executed (reason: Docker approval required) |
| DEF-16 | Frontend accessibility | TypeScript/build and Playwright accessibility checks are pending. | Clean-copy `npm ci` was attempted; PowerShell rejected npm before it started. | Not executed (reason: local execution policy) |

## Environment execution log

| Command/check | Result |
|---|---|
| `dotnet --info` with writable environment variables | Executed-Fail — SDK 10.0.401 workload initialization throws a `NullReferenceException`; command ends with the `path1` null error. |
| `dotnet nuget locals all --list` with writable environment variables | Executed-Fail — same `path1` null failure after first-run initialization. |
| `dotnet restore --configfile .\\nuget.config` with writable environment variables | Executed-Fail — same `path1` null failure. |
| `dotnet build OpsRescue.Tests/OpsRescue.Tests.csproj --no-restore` | Executed-Fail — `ResolvePackageFileConflicts` cannot read `C:\Users\admin\\.nuget\\packages\\system.threading.channels\\7.0.0\\lib\\net7.0\\System.Threading.Channels.dll`. |
| `dotnet test ... --no-restore --no-build` | Executed-Pass for the pre-existing compiled test assembly only; new regression source was not included. |
| User-run `dotnet test .\\OpsRescue.Tests\\OpsRescue.Tests.csproj` | Executed-Pass (user-run, local) — total 8, succeeded 8, failed 0, skipped 0. Existing: 2 authentication/incident facts plus 4 policy theory cases. New: 2 detection-rule facts. |
| Clean frontend copy excluding `node_modules`: `npm ci` | Not executed (reason: PowerShell `AuthorizationManager check failed` before npm started). |
| Playwright dependency check | Not executed (reason: `@playwright/test` is absent from `package.json` and `package-lock.json`). |
| Process lock inspection | Executed-Pass for current state — no `node`, `vite`, `npm`, or `docker` process was running; `handle.exe` is not installed, so no historical lock holder can be named. |

## Secret response

The database password and JWT key found in old commit `40f69e27cc3a` are compromised. Rotate both immediately, invalidate sessions, and update deployment secret stores. Values are deliberately excluded from this log.

A gitleaks workflow is added at `.github/workflows/secret-scan.yml`. It scans repository history on pushes and pull requests. History cleanup is described only; it is not run. Cleanup requires a separately approved operation because it rewrites shared history and requires coordinated force-push and clone refresh.

## Resolution policy

A defect is closed only when a regression test exists and the corresponding command is **Executed-Pass**. A skipped or blocked check remains open and is never counted as passing.
