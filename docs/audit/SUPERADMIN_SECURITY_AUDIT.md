# SUPERADMIN_SECURITY_AUDIT.md

## Isolation & Authentication Boundary
- Completely separate App Router group (`src/app/(superadmin)/superadmin/*`), dark layout, independent cookie (`nd_admin_session`, `HttpOnly`, `SameSite=Strict`, `Secure` in prod).
- Edge middleware redirects unauthenticated `/superadmin/*` pages to `/superadmin/login` (`HTTP 307`).
- Every `/api/admin/*` route enforces server-side DB RBAC via `requireAdmin(permission)`.
- `Cache-Control: no-store, no-cache, must-revalidate, private` verified on `/superadmin` and `/api/admin/*`.

## Sensitive Access & Audit Integrity
- Privileged AI conversation inspection (`GET /api/admin/ai/conversations/[id]`) requires `conversations.read` AND a logged `reason` parameter (min 5 characters); records `conversation.inspect_privileged` in `audit_logs`.
- Audit log immutability trigger (`prevent_audit_log_mutation`) verified via `tests/integration/security-audit.test.ts`: both `UPDATE` and `DELETE` on `audit_logs` throw database errors.
- Trigger `search_path` hardened in `0003_security_rls_and_indexes.sql` (`SET search_path = public, pg_temp`).
- Admin suspension/revocation (`POST /api/admin/security`) now immediately revokes all active `admin_sessions`.

## Remaining Operational Prerequisite
- Rotate default Superadmin account password (`admin` / `admin@123`) and enroll TOTP MFA (`/api/admin/auth/mfa`) before exposing Superadmin to the public internet.
