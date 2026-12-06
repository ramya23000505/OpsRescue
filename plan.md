# OpsRescue Frontend Plan

## Scope and approach

Deliver a frontend-only React 18 + TypeScript + Vite application for the Frontend Lead scope: the Control Tower, Event & Exception Detection, and Incident Management screens, with authentication screens and compact navigation/contract summaries for teammate modules. Keep the existing Control Tower, Event Detection and Incident Management workspace data locally seeded and stateful when operational data APIs are unavailable, but make authentication backend-only. Add typed registration and JWT login against the supplied ASP.NET API; persist only `opsrescue_token`, restore authenticated identity through `/Auth/me`, and enforce immutable per-account roles in route guards and role-specific dashboards. Centralize API access in `frontend/src/services/api.ts`, attach bearer tokens to protected calls, handle 401/403 explicitly, and use dynamic role-field schema with typed fallback defaults.

## Project structure

- `OpsRescue.Frontend.sln` and `frontend/OpsRescue.Frontend.esproj`: Visual Studio Community 2022 solution/project wrapper; startup command is `npm run dev`.
- `frontend/src/types/auth.ts` and `context/AuthContext.tsx`: backend DTOs, JWT session restore, role routing and locked identity.
- `frontend/src/types.ts`, `data/demoData.ts`, `context/AppContext.tsx`: typed operational models, seeded workspace data, durable demo state and actions.
- `frontend/src/services/api.ts`: typed API client, auth/session endpoints, bearer headers, 401/403 behavior, operational-data fallback and authenticated SignalR lifecycle.
- `frontend/src/pages/RoleDashboard.tsx` and `components/ProtectedRoute.tsx`: four role dashboard routes, role profile display, dashboard API fetches and authorization guards.
- `frontend/src/components/`: application shell, navigation, KPI cards, modal and reusable table/status elements.
- `frontend/src/pages/`: login/register, Control Tower, Event Detection, Incident Management, and teammate-module contract summaries.
- `frontend/src/styles.css`: IBM Carbon-inspired design tokens, layout, responsive behavior and flat-square component styling.
- `frontend/public/manus-routes.json`: route declaration for preview tooling.

## Design

Use the supplied IBM Carbon token system as the approved visual reference: IBM Plex Sans; IBM Blue `#0f62fe` with specified hover/pressed blues; white canvas and `#f4f4f4` surface; `#e0e0e0` hairlines; `#161616` ink; prescribed muted/subtle text and success/warning/error colors. Enforce flat square geometry (0px radii everywhere), no shadows and no gradients. Use a 256px dark navigation rail, a compact 48px top bar, dense data tables, sharply delineated surface contrast and a minimal dark footer. Large KPI values use light 32–42px typography; body/table text uses 14px/1.29 and 0.16px tracking; captions use 12px and 0.32px tracking.

## Runtime and integration

Keep the deliverable frontend-only; the optional Vite proxy targets `https://localhost:7269` for `/api` and `/hubs/incidents`, while `VITE_API_BASE_URL` defaults to `https://localhost:7269/api`. Authentication and role dashboards use the supplied backend; if it is offline, report the connection issue rather than issuing a mock login. Start SignalR only for Admin, Operations Manager and Operations User, and show a live indicator only after successful hub connection. Existing workspace searches, filters, manual event/incident creation, triage, incident workflow updates, investigation notes, escalation and CSV export remain available as seeded local demo interactions after authentication; do not present these interactions as backend writes. Integration contract-summary pages must not fabricate live impact or execution data; only add REST graph/status/dispatch behavior after exact backend DTO and endpoint contracts are supplied. The frontend signup hides Admin, but anonymous Admin rejection and privileged provisioning must also be enforced by the backend. Configure Vite on port 5173 and keep the application buildable with `npm install` / `npm run build`.
