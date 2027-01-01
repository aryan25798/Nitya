# API Documentation

## User Platform APIs (`/api/*`)

- `GET /api/health` — Database health and latency probe.
- `POST /api/auth/register` | `POST /api/auth/login` | `POST /api/auth/logout` | `GET /api/auth/me`
- `POST /api/sync/merge` — Conflict-safe guest-to-cloud merge for playlists, routines, bookmarks, and Japamala sessions.
- `GET /api/scriptures` | `GET /api/scriptures/[slug]`
- `GET|POST|DELETE /api/nitya/{playlists,routines,bookmarks}` | `GET|POST /api/nitya/history`
- `GET|POST /api/japamala/sessions` | `GET|PUT /api/japamala/goals`
- `GET /api/panchang?date=YYYY-MM-DD&city=...` | `GET /api/festivals`
- `GET /api/pujas` | `GET /api/pujas/[slug]`
- `GET|POST /api/reminders` | `PATCH|DELETE /api/reminders/[id]`
- `POST /api/ai/chat` (supports `stream: true` SSE) | `GET /api/ai/conversations` | `GET /api/ai/conversations/[id]`
- `POST /api/mcp` — JSON-RPC 2.0 endpoint (`tools/list`, `tools/call`).

## Superadmin APIs (`/api/admin/*`)

Every route requires an authenticated `nd_admin_session` cookie AND verifies granular RBAC permissions via `requireAdmin(permission)`.

- `POST /api/admin/auth/login` | `POST /api/admin/auth/logout` | `GET /api/admin/auth/me` | `GET|POST /api/admin/auth/mfa`
- `GET /api/admin/dashboard?range=7d|30d|90d|all`
- `GET|POST /api/admin/scriptures` | `GET|PATCH|DELETE /api/admin/scriptures/[id]` | `POST /api/admin/scriptures/[id]/verses`
- `GET /api/admin/users` | `GET|PATCH /api/admin/users/[id]`
- `GET|DELETE /api/admin/playlists` | `GET|POST|DELETE /api/admin/festivals` | `GET|POST|DELETE /api/admin/pujas` | `GET|DELETE /api/admin/reminders`
- `GET /api/admin/ai/conversations` | `GET|PATCH /api/admin/ai/conversations/[id]?reason=...`
- `GET|PATCH /api/admin/ai/providers` | `GET|PATCH /api/admin/ai/mcp`
- `POST /api/admin/bulk/preview` | `GET|POST /api/admin/bulk/jobs` | `POST /api/admin/bulk/jobs/[id]/action` | `GET /api/admin/bulk/jobs/[id]/failures` | `GET /api/admin/bulk/jobs/[id]/export` | `POST /api/admin/bulk/import`
- `GET|POST /api/admin/security` | `GET /api/admin/audit` | `GET|PATCH /api/admin/settings`
