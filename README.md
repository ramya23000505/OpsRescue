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

The frontend targets `https://localhost:7269/api` by default. To use the included Vite proxy (recommended for local development and to avoid browser CORS configuration), copy `frontend/.env.example` to `frontend/.env.local`; it sets `VITE_API_BASE_URL=/api`. Vite forwards `/api` and `/hubs` to `https://localhost:7269` with local HTTPS certificate validation disabled for the proxy connection. The API must be running, and its HTTPS development certificate should be trusted by the browser.

Authentication endpoints used by the client:

- `GET /api/Auth/roles/fields` — loads registration field rules; typed fallback rules are used if this endpoint is temporarily unavailable.
- `POST /api/Auth/register` — creates an account using first name, last name, username, email, phone number, password, role, and only the fields for that role.
- `POST /api/Auth/login` — authenticates with `{ "emailOrUsername": "…", "password": "…" }`. The login screen also asks the user to choose their role; because the backend contract does not accept a role field, the frontend compares that choice with the role returned by the authenticated response and clears the session if they do not match.
- `GET /api/Auth/me` — restores the active account and role profile when a saved token exists.
- `GET /api/Dashboard/{role}` — loads the dashboard endpoint for the signed-in role.

Successful registration/login stores the JWT in `localStorage` as `opsrescue_token`. Protected requests send `Authorization: Bearer <token>`. A 401 clears the token and returns the user to sign-in; a 403 displays Access Denied. Roles are fixed to the account: Admin, Operations Manager, Operations User, or Delivery Partner. The sidebar displays the authenticated identity and role but does not allow changing it.

If the backend is unavailable, role-field defaults still let users view the registration form, but registration and login require the API; there is no mock/demo sign-in. After authentication, existing workspace pages retain their seeded local operational records and interactions when their operational data endpoints are unavailable.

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
