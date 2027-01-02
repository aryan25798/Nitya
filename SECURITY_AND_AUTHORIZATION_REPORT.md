# Security and Authorization Report

## Backend Authorization & RBAC Enforcement

All new and updated endpoints enforce server-side authentication and granular RBAC permissions via `requireAdmin()` before parsing or mutating sensitive data:

| Endpoint | Method | Required Permission |
|---|---|---|
| `/api/admin/scriptures` | `GET` / `POST` | `scriptures.read` / `scriptures.create` (+ `scriptures.publish` when publishing directly) |
| `/api/admin/scriptures/[id]` | `GET` / `PATCH` / `DELETE` | `scriptures.read` / `scriptures.update` (+ `scriptures.publish` on status change) / `scriptures.delete` |
| `/api/admin/scriptures/[id]/verses` | `GET` / `POST` | `scriptures.read` / `scriptures.update` |
| `/api/admin/scriptures/[id]/audio` | `GET` / `POST` / `DELETE` | `scriptures.read` / `scriptures.update` / `scriptures.update` |
| `/api/admin/scriptures/parse-file` | `POST` | `scriptures.create` |
| `/api/admin/integrity` | `GET` / `POST` | `scriptures.read` / `settings.manage` |

## Input Validation & Injection Defenses

- **UUID validation**: `isValidUuid(id)` guards dynamic route params (`[id]`, `audioId`) before executing SQL queries (`400 Bad Request`).
- **Parameterized SQL**: All queries use `$1, $2, ...` placeholders across routes, bulk engine, and orphan diagnostics.
- **File upload hardening**: `parse-file` rejects files > `2 MB`, non-allowlisted extensions, and binary/executable magic bytes (`MZ`, `ELF`, `ZIP/JAR`), and sanitizes filenames.
- **URL hardening**: `audio` route rejects non-HTTPS protocols, embedded credentials (`username`/`password`), and non-audio extensions.
- **Cache control**: `GET /api/admin/integrity` sets `Cache-Control: private, no-store` so diagnostic data is never edge-cached.
- **Audit trail**: Mutations record actor ID, email, action, target entity/ID, result, and structured metadata via `writeAuditLog()`.

## Preserved Credentials & Open Launch Blockers

- Existing Superadmin credentials (`admin` / `admin@123`) were **preserved unchanged** per owner instruction.
- **`OPS-001` (Critical — Deferred by Owner)**: Rotate default Superadmin credentials on live Supabase and enroll TOTP MFA prior to public production launch.
- No secrets, API keys, or tokens are logged or committed in any report or code change.
