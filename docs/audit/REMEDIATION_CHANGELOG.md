# REMEDIATION_CHANGELOG.md

## Database Migrations
- **Added** `supabase/migrations/0003_security_rls_and_indexes.sql` — Enabled RLS on 17 remaining public tables, added 6 read-only policies for published public catalog tables, pinned `search_path = public, pg_temp` on `prevent_audit_log_mutation()`, and added 22 covering foreign-key indexes. Applied cleanly to live Supabase `pmscddianradgvbvvpzh`.

## Security & Platform Core
- **Updated** `src/lib/security/sanitize.ts` — Added `isValidUuid()`, `sanitizeSlug()`, and `sanitizeGuestSessionId()`.
- **Updated** `src/lib/security/csrf.ts` — Added `Sec-Fetch-Site: cross-site` and `Referer` fallback validation.
- **Updated** `src/lib/security/session.ts` — Added `sameSite` parameter to `cookieOptions()`.
- **Updated** `src/middleware.ts` — Enforced CSRF validation on all state-changing `/api/*` requests; added `Content-Security-Policy` and production `Strict-Transport-Security`.
- **Updated** `src/app/api/admin/auth/login/route.ts` — Tightened `nd_admin_session` cookie to `sameSite: 'strict'`.
- **Updated** `src/lib/ai/orchestrator.ts` — Fixed cross-user AI conversation IDOR (`ConversationAccessError`), sanitized UI context hints, and fenced untrusted tool outputs.

## Bulk Operations & Dependencies
- **Removed** `xlsx@0.18.5` from `package.json` / `package-lock.json`.
- **Added** `src/lib/bulk/xlsx-codec.ts` — Zero-dependency OOXML reader/writer with zip-bomb cap (25 MB) and prototype-pollution protection.
- **Updated** `src/lib/bulk/parsers.ts` and `src/lib/bulk/exporter.ts` — Switched to `xlsx-codec.ts` and neutralized CSV formula injection.
- **Updated** `src/lib/bulk/engine.ts` — Added `requiredPermissionsForBulk()`, `safeExportColumnsFor()`, live multi-permission re-checking per chunk, and explicit `bulk_publish` branching.

## API Route Hardening
- **Updated** `/api/admin/bulk/jobs`, `/api/admin/bulk/preview`, `/api/admin/bulk/jobs/[id]/action`, `/api/admin/bulk/jobs/[id]/export`, `/api/admin/bulk/jobs/[id]/failures` — Entity-specific RBAC, UUID checks, and array bounds.
- **Updated** `/api/admin/security/route.ts` — Immediate revocation of `admin_sessions` on suspend/revoke.
- **Updated** `/api/admin/ai/providers/route.ts` — Approved OpenAI/Gemini model allowlists.
- **Updated** `/api/mcp/route.ts`, `/api/ai/chat/route.ts`, `/api/sync/merge/route.ts` — Rate limits, guest session header sanitization, `ConversationAccessError` HTTP 403 mapping, and strict `.max()` array bounds.
- **Updated** `/api/admin/users/[id]`, `/api/admin/scriptures/[id]`, `/api/admin/ai/conversations/[id]`, `/api/ai/conversations/[id]`, `/api/reminders/[id]` — `isValidUuid()` guards returning HTTP 400.

## Offline PWA & Automated Audit Tests
- **Updated** `public/sw.js` — Bumped to `nityadham-v2`; excluded all non-catalog `/api/*` paths.
- **Added** `tests/integration/security-audit.test.ts` (23 tests) and `tests/e2e/audit-responsive-a11y.spec.ts` (5 Playwright suites).

## OPS-002..005 Production Hardening
- **Upgraded** `next@16.5.3`, `zod@4.6.7`, `@modelcontextprotocol/sdk@1.32.3` (`npm audit --omit=dev` → **0 vulnerabilities**); updated 5 `z.record()` calls and removed deprecated `eslint` key from `next.config.ts`.
- **Updated** `src/lib/security/rate-limit.ts` & all 7 API/MCP call sites — Added `checkRateLimitAsync()` with Upstash Redis REST pipeline and graceful in-memory fallback.
- **Added** `src/lib/observability/monitor.ts`, `src/app/error.tsx`, `src/app/global-error.tsx`, and enriched `/api/health` telemetry.
- **Added** `src/lib/db/backup.ts`, `scripts/db-backup.ts`, `scripts/db-restore.ts`, `package.json` scripts (`db:backup`, `db:restore`), and `.github/workflows/scheduled-backup.yml`.
- **Added** `GET /api/auth/export`, `DELETE /api/auth/account`, `/privacy`, `/terms`, registration consent + DPDP self-service UI in `/settings`, footer/drawer links, and `docs/DPDP_DPA_CHECKLIST.md`.
- **Added** `.github/workflows/ci-security-gate.yml`, `.github/workflows/uptime-monitor.yml`, `vercel.json` (`bom1`), updated `.env.example` & `.gitignore`.
- **Added** `tests/integration/ops-hardening.test.ts` (3 tests).
