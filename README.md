# OpsRescue Frontend — Lavanya S scope

Frontend-only React 18 + TypeScript + Vite implementation of the OpsRescue operations intelligence platform. Includes backend-aligned account registration and JWT login, four role dashboards, Control Tower, Event & Exception Detection, Incident Management, and teammate-module API contract summaries.

## Run locally

Requirements: Node.js 22 and npm 10. Open `OpsRescue.Frontend.sln` in Visual Studio Community 2022 with the Node.js development workload installed. The solution startup project runs `npm run dev` on port 5173. From a terminal, run:

```bash
cd frontend
npm install
npm run dev
```

To verify a production build, run `npm run build` in `frontend/`.

## Connect the ASP.NET backend

The frontend defaults to the same-origin `/api` path. Vite proxies `/api` and `/hubs` to the ASP.NET backend at `https://localhost:7269`, matching the backend's HTTPS launch profile. For local development, `.env.local` is optional; copy `frontend/.env.example` only if you want to set `VITE_API_BASE_URL=/api` explicitly. The proxy accepts the backend's local development certificate; trust the certificate if the browser must open Swagger or the API directly.

Authentication endpoints used by the client:

- `GET /api/Auth/roles/fields` — loads registration field rules; typed fallback rules are used if this endpoint is temporarily unavailable.
- `POST /api/Auth/register` — creates an account using first name, last name, username, email, phone number, password, role, and only the fields for that role. Admin is excluded from self-service signup; the backend must also reject anonymous Admin registration and provision Admin accounts through an authorized process.
- `POST /api/Auth/login` — authenticates with `{ "emailOrUsername": "…", "password": "…" }`. The login screen also asks the user to choose their role; because the backend contract does not accept a role field, the frontend compares that choice with the role returned by the authenticated response and clears the session if they do not match.
- `GET /api/Auth/me` — restores the active account and role profile when a saved token exists.
- `GET /api/Dashboard/{role}` — loads the dashboard endpoint for the signed-in role.

Successful registration/login stores the JWT in `localStorage` as `opsrescue_token`. Protected requests send `Authorization: Bearer <token>`. A 401 clears the token and returns the user to sign-in; a 403 displays Access Denied. Roles are fixed to the account: Admin, Operations Manager, Operations User, or Delivery Partner. The sidebar displays the authenticated identity and role but does not allow changing it.

Login, registration, session restore, and role dashboards call the backend. Registration requires all role-specific fields because the current backend validates them. If the backend is unreachable, users cannot sign in or register; there is no mock/demo authentication. This repository's backend currently does not include Events, Incidents, or Control Tower data controllers, so these operational screens are labeled snapshot/demo data and their local edits are not sent to the server. Operational GET requests use seeded data only when the network is unreachable or an endpoint returns 404; other HTTP errors remain visible and do not replace workspace state.

## Realtime and integration boundaries

The SignalR client attempts `/hubs/incidents` only for Admin, Operations Manager, and Operations User. The current backend `Program.cs` does not register SignalR or map this hub, so its connection will remain unavailable until the backend adds the hub. When implemented, the client reports `LIVE` only after a successful connection and refreshes after `EventCreated`, `IncidentCreated`, and `IncidentStatusChanged`. Delivery Partner accounts do not open this hub. The Vite `/hubs` WebSocket proxy is configured.

The current frontend snapshot contains contract-summary pages but has no documented REST response contracts for impact graph edges or recovery execution status/dispatch. Those screens now show explicit unavailable/read-only messages rather than fabricated graph/execution responses or dispatch buttons. Backend anonymous Admin registration protection is also required; hiding Admin in the UI alone is not security.

## Routes

- `/dashboard/admin`
- `/dashboard/operations-manager`
- `/dashboard/operations-user`
- `/dashboard/delivery-partner`
- `/control-tower`, `/events`, `/incidents`
- `/login`, `/register`

## Project layout

- `OpsRescue.Frontend.sln`: Visual Studio solution.
- `frontend/OpsRescue.Frontend.esproj`: Visual Studio JavaScript project wrapper.
- `frontend/src/context/AuthContext.tsx`: JWT storage, session restore, authenticated user and connection state.
- `frontend/src/types/auth.ts`: authentication DTOs, role field rules and dashboard route maps.
- `frontend/src/services/api.ts`: typed API client, bearer headers, auth error handling, operational-data fallback and SignalR integration.
- `frontend/src/components/ProtectedRoute.tsx`: role and authentication route guards.
- `frontend/src/pages/`: account screens, role dashboards, operational screens and teammate-module summaries.
- `frontend/public/manus-routes.json`: static route manifest.

## GitHub

The root `.gitignore` excludes `node_modules/`, `dist/` and Visual Studio user files. GitHub Actions installs from `frontend/package-lock.json` and runs the TypeScript/Vite production build.
