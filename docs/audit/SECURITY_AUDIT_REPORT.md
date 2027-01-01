# SECURITY_AUDIT_REPORT.md

## Scope & Methodology
Security testing followed OWASP ASVS, OWASP Top 10, and OWASP API Security Top 10 using static inspection, live Supabase Security Advisor (`get_advisors`), live PostgREST anon probing, `npm audit --omit=dev`, Vitest integration tests (`tests/integration/security-audit.test.ts`), and Playwright HTTP boundary tests (`tests/e2e/audit-responsive-a11y.spec.ts`).

## Confirmed Findings Summary
- **Critical (2 found, 2 fixed in code):**
  - `FIND-001`: 17 public Supabase tables lacked Row Level Security (exposing tables like `user_sessions`, `admin_roles`, `ai_tool_executions`, `mcp_execution_logs`, `bulk_job_items`, `platform_settings` to PostgREST). **Fixed** via `0003_security_rls_and_indexes.sql` and verified live via PostgREST anon check (0 rows returned on all 13 sensitive tables tested).
  - `FIND-002`: Cross-user AI conversation IDOR in `src/lib/ai/orchestrator.ts`. **Fixed** with strict `user_id` / `guest_session_id` ownership check (`ConversationAccessError` → HTTP 403) and regression-tested.
- **High (4 found, 4 fixed in code):**
  - `FIND-003`: `verifyCsrfOrigin()` existed in `src/lib/security/csrf.ts` but was never enforced in `src/middleware.ts` or API routes. **Fixed** globally in `middleware.ts` + `Sec-Fetch-Site: cross-site` / `Referer` checks.
  - `FIND-004`: Bulk endpoints checked `bulk.execute`/`bulk.delete` without entity-specific permissions (e.g., `content_admin` could invoke `bulk_export` on `users`). **Fixed** via `requiredPermissionsForBulk()` across preview, create, action, export, and chunk processor.
  - `FIND-005`: Vulnerable `xlsx@0.18.5` (Prototype Pollution & ReDoS, no npm patch). **Fixed** by uninstalling `xlsx` and implementing zero-dependency `src/lib/bulk/xlsx-codec.ts`.
  - `FIND-006`: Missing `Content-Security-Policy`, production `Strict-Transport-Security`, and `SameSite=Strict` admin cookie. **Fixed**.
- **Medium (6 found, 6 fixed in code):** `FIND-007` (SW cache exclusion), `FIND-008` (admin suspend session revocation), `FIND-009` (MCP/sync rate limits & header sanitization), `FIND-010` (`SELECT *` replaced by explicit export columns), `FIND-011` (CSV/XLSX formula injection neutralization), `FIND-013` (UUID validation + model allowlist + sync array bounds).
- **Low / Informational (2 found, 2 fixed):** `FIND-012` (22 unindexed foreign keys + mutable trigger `search_path`), `FIND-014` (bulk `bulk_publish` SQL branch cleanup).

## Live Supabase PostgREST Anon Verification (Post-Fix)
Tested with `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`:
- `user_sessions`, `admin_users`, `admin_sessions`, `admin_roles`, `audit_logs`, `platform_settings`, `ai_messages`, `ai_conversations`, `ai_tool_executions`, `mcp_execution_logs`, `bulk_jobs`, `bulk_job_items`, `users`: **HTTP 200, rows = 0** (default-deny RLS active).
- `scriptures` (published catalog): **HTTP 200, rows = 12**.
- `content_sources` (public attribution): **HTTP 200, rows = 9**.
- `panchang_records`: **HTTP 200, rows = 0**.

## Live HTTP Boundary Verification (Playwright)
- `GET /`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy` with `frame-ancestors 'none'`.
- `POST /api/auth/login` with `Origin: https://evil.example`: **HTTP 403**.
- `GET /api/admin/dashboard` unauthenticated: **HTTP 401**, `Cache-Control: no-store`.
- `GET /superadmin` unauthenticated: **HTTP 307** → `/superadmin/login`.
- `GET /api/ai/conversations/not-a-uuid`: **HTTP 400/401** (no 500 error).
- `POST /api/mcp` with malformed JSON: **HTTP 400**.
