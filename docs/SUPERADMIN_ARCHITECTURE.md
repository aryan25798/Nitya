# Superadmin Architecture

The Superadmin Portal (`/superadmin`) is architected as an independent enterprise application:

- **Independent Authentication**: Dedicated `admin_users` and `admin_sessions` tables, `nd_admin_session` HTTP-only cookie, and optional RFC 6238 TOTP MFA.
- **No Frontend-Only Guards**: Every protected layout (`(protected)/layout.tsx`) and every `/api/admin/*` route validates sessions and RBAC permissions server-side.
- **Zero Public Caching**: `src/middleware.ts` enforces `Cache-Control: no-store, no-cache, must-revalidate, private` on `/superadmin` and `/api/admin`. The Service Worker explicitly bypasses these routes.
- **Navigation Groups**: Overview, Content Management, User Management, Spiritual Features, AI Management, Data Operations, Security & Settings.
- **Genuine Operational Metrics**: Dashboard runs indexed SQL aggregate queries with date-range filters (`7d`, `30d`, `90d`, `all`). No mock numbers.
