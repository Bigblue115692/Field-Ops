# Field Ops — Frontend

React 19 + Vite + Tailwind CSS v4 + Axios + React Router. Functional
requirements: `USER_STORIES.md`. Visual design: `wireframes/`.
Backend contract: `../backend/CLAUDE.md` and the API PNGs in each backend app.

## Commands

Run from the repo root (Docker) or from `frontend/` (local Node 22+).

```bash
docker compose up -d --build frontend      # http://localhost:5173
npm install                                # local only
npm run dev                                # proxies /api to http://localhost:8000
npm run build
npm test                                   # Vitest + Testing Library (tests/)
```

The dev server proxies `/api` to Django (`VITE_API_PROXY_TARGET`, set to
`http://backend:8000` in Compose). Requests are same-origin, so the backend
has no CORS configuration. `changeOrigin` stays false so Django sees the
browser's `localhost` Host, which `DJANGO_ALLOWED_HOSTS` allows.

## Structure

- `src/api/`: Axios client (`client.js` adds `Authorization: Token …`,
  signs out on any 401), one module per resource, `errors.js` turns DRF
  errors into `{ message, fieldErrors, status }`.
- `src/context/`: `AuthContext` (session), `ToastContext` (notifications).
- `src/hooks/`: `useAuth`, `useToast`, `useApiData` (load/error/reload),
  `useAdminData` (dashboard collections), `useLocationSummary` (polls the
  AI summary; independent of the history so a failure never hides reports).
- `src/routes/`: `AppRoutes`, `ProtectedRoute`/`PublicOnlyRoute`, `paths.js`
  (role home paths and the post-login redirect allowlist).
- `src/pages/`: exactly three pages: `LoginPage`, `AdminDashboardPage`,
  `ServiceHistoryPage`. Do not add pages; admin features are sections of the
  dashboard selected by `?section=overview|reports|locations|technicians|distribution|account`.
- `src/layouts/`: `AdminLayout` (sidebar/drawer), `ServiceHistoryLayout`.
- `src/components/{common,auth,dashboard,serviceHistory}/`: UI components.
- `src/utils/`: formatting and client-side validation helpers.
- `tests/`: Vitest suites; `helpers.jsx` renders with fake auth + router.

## Conventions

- Roles: `user.is_staff` true = Office Admin (`/dashboard`), false =
  Electrician (`/service-history`). Route guards are UX only; the backend
  enforces every permission. Never hide a backend authorization gap in the UI.
- Session: the DRF token is kept in `sessionStorage` (`fieldops.token`), never
  logged. On reload the user is re-fetched from `/users/me/`. A password change
  returns a rotated token, which must replace the stored one.
- No mock data or simulated success: every screen reads and writes the real API.
- Destructive actions go through `ConfirmDialog`; results are reported with
  `useToast`; server field errors are shown on the matching input.
- Icons are inline SVG (`components/common/Icon.jsx`) and the chart is plain
  SVG. Don't add UI or chart libraries without approval.

## Known backend gaps (stories not fully implementable yet)

1. Technicians see only locations an admin assigned them through the
   "Send Service History" section (emailed link to
   `/service-history?location=<id>`); anything else is a 403, shown as
   "Service history unavailable". Attachments open through the authenticated
   download endpoint as a blob; file sizes are not returned.
2. Assignments cannot be listed or revoked from the UI yet.
3. Attachments cannot be removed from a report (PATCH only appends).
4. No report status, follow-ups or notifications in the data model, so those
   wireframe widgets are omitted.
5. No server-side search, sort or pagination: filtering is client-side over
   the full list, which will need server support as data grows.
