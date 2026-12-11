# OpsRescue QA test plan

## Scope

This plan covers the `qa/enterprise-hardening` branch and the 16 review areas shown in the read-only review workflow. Existing staged, unstaged, and untracked work is outside this audit unless a test reads it. No history rewriting is part of this work.

Every result uses one of these labels:

- **Executed-Pass**: the check ran and met its assertion.
- **Executed-Fail**: the check ran and exposed a failure.
- **Not executed (reason)**: the check could not run. This is never a pass.

## Environment blockers

- **.NET restore/build:** Executed-Fail. With writable `DOTNET_CLI_HOME`, `NUGET_PACKAGES`, `NUGET_HTTP_CACHE_PATH`, `APPDATA`, `LOCALAPPDATA`, `HOME`, and `ProgramData`, SDK `10.0.401` still fails during workload initialization and restore with `Value cannot be null. (Parameter 'path1')`. A no-restore build also fails because the SDK cannot read a global NuGet DLL and reports `UnauthorizedAccessException`.
- **Frontend npm:** Not executed (reason: `npm ci` was attempted in a clean copy without `node_modules`, but PowerShell rejected the npm process under the local execution policy before npm started).
- **Docker fallback:** Not executed (reason: the Docker SDK fallback requires approval for the exact `docker run` command documented in `DEFECT_LOG.md`).
- **Authenticated role flows:** Not executed (reason: `E2E_<ROLE>_EMAIL` and `E2E_<ROLE>_PASSWORD` are not present).
- **User-run xUnit suite:** Executed-Pass (user-run, local). Total 8, succeeded 8, failed 0, skipped 0. The six existing cases are two tests in `AuthenticationAndIncidentTests` plus four `PolicyServiceTests` theory cases. The two new cases are both facts in `DetectionRuleServiceTests`.

## Review-area matrix

| ID | Review area | Primary checks | Current result |
|---|---|---|---|
| QA-01 | Authentication | Missing/invalid JWT, issuer, audience, algorithm, expiry, key length | Not executed (reason: app host cannot be restored locally) |
| QA-02 | RBAC routes and roles | Anonymous denial and role-specific route policy | Executed-Pass for source inspection; runtime role matrix not executed (credentials absent) |
| QA-03 | Control Tower and SignalR | Hub authentication, group routing, event broadcast | Not executed (reason: app host and broker are unavailable) |
| QA-04 | Live Delivery Map | API loading, UTC rendering, missing coordinate handling | Not executed (reason: frontend check blocked by npm policy) |
| QA-05 | Events and detection rules | Rule match precedence, paused-rule fallback, event persistence | Executed-Pass (user-run, local) — both new detection-rule tests are included in the 8-test run |
| QA-06 | Incident management | Required fields, event/incident pairing, idempotent escalation | Not executed (reason: service integration test requires successful restore) |
| QA-07 | Impact analysis and blast radius | Counts, graph links, exposure dossier consistency | Not executed (reason: service integration test requires successful restore) |
| QA-08 | SLA risk analysis | Severity thresholds, trend points, buffer calculations | Not executed (reason: service integration test requires successful restore) |
| QA-09 | Recovery simulator | Strategy ordering, recommendation, approval tier | Not executed (reason: service integration test requires successful restore) |
| QA-10 | Policy thresholds | Approval and dispatch boundaries | Not executed (reason: authenticated API host unavailable) |
| QA-11 | Recovery execution | Dispatch state transitions and audit entries | Not executed (reason: broker/database unavailable) |
| QA-12 | Accountability and trust | Approval actor, execution outcome, trust-score linkage | Not executed (reason: authenticated API host unavailable) |
| QA-13 | MySQL migrations and seeds | Ordering, least privilege, constraints, repeatability | Not executed (reason: MySQL container not available) |
| QA-14 | Backend configuration | Required secrets, CORS validation, forwarded headers, rate limits | Executed-Pass for static assertions; runtime startup matrix not executed |
| QA-15 | Docker, Compose, and deployment | Health checks, non-root runtime, secret injection, migration behavior | Not executed (reason: Docker approval required) |
| QA-16 | Frontend accessibility | Labels, keyboard navigation, contrast, semantic status | Not executed (reason: npm/Playwright could not start) |

## Automated test assets

- `OpsRescue.Tests/DetectionRuleServiceTests.cs` covers case-insensitive keyword matching, severity escalation, and paused-rule fallback. Its compile-enabled run is pending the SDK/NuGet blocker.
- `OpsRescue-Frontend/frontend/playwright.config.ts` defines a local API/UI base URL and conservative timeouts.
- `OpsRescue-Frontend/frontend/e2e/unauthenticated.spec.ts` checks unauthenticated API denial without credentials.
- `OpsRescue-Frontend/frontend/e2e/authenticated.spec.ts` contains role flows gated by `E2E_<ROLE>_EMAIL` and `E2E_<ROLE>_PASSWORD`. Missing credentials produce explicit skipped tests.

## Execution order

1. Restore and build backend with writable caches.
2. Run xUnit regression tests.
3. Run frontend `npm ci`, `npm run check`, and `npm run build` in a copy without `node_modules` if the repository install is locked.
4. Start the API and run unauthenticated Playwright checks.
5. Set role credentials and run authenticated Playwright checks.
6. Run MySQL and Docker checks after Docker approval.
7. Record every result in `DEFECT_LOG.md` with the exact command and label.

## History cleanup decision

The secret-bearing commit must be treated as compromised. Rotate the database password and JWT key first. History cleanup is intentionally not run in this audit. A separate, approved operation should coordinate `git filter-repo` or equivalent, force-push protection, clone refresh, and secret revocation. No history rewriting is authorized here.
