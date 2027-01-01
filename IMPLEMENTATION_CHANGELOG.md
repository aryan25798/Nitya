# Implementation Changelog

## Database Migrations

- **Added & applied to live Supabase (`pmscddianradgvbvvpzh`)**:
  - `supabase/migrations/0004_auth_verification_and_oauth.sql`: added `auth_provider`, `google_sub`, and `avatar_url` to `users`; created `email_verification_tokens` and `password_reset_tokens` with `user_id` indexes and default-deny RLS.

## Added Files

- **Public Sanctuary Auth Pages & Legal Routes**
  - `src/app/(public)/layout.tsx`
  - `src/app/(public)/login/page.tsx`
  - `src/app/(public)/register/page.tsx`
  - `src/app/(public)/verify-email/page.tsx`
  - `src/app/(public)/reset-password/page.tsx`
  - `src/app/(public)/privacy/page.tsx` (moved from `(user)/`)
  - `src/app/(public)/terms/page.tsx` (moved from `(user)/`)
- **Authentication & Email Backend**
  - `src/lib/email/mailer.ts`
  - `src/app/api/auth/verify-email/route.ts`
  - `src/app/api/auth/resend-verification/route.ts`
  - `src/app/api/auth/forgot-password/route.ts`
  - `src/app/api/auth/reset-password/route.ts`
  - `src/app/api/auth/google/route.ts`
  - `src/app/api/auth/google/callback/route.ts`
- **Global AI Companion & Authenticated Shell**
  - `src/components/user/CompanionContext.tsx`
  - `src/components/user/GlobalCompanion.tsx`
  - `src/components/user/UserShell.tsx`
- **Automated Tests**
  - `tests/integration/auth-mcp-upgrade.test.ts`
  - `tests/e2e/auth-global-companion.spec.ts`

## Deleted / Moved Files

- `src/app/(user)/privacy/page.tsx` → moved to `src/app/(public)/privacy/page.tsx`
- `src/app/(user)/terms/page.tsx` → moved to `src/app/(public)/terms/page.tsx`

## Modified Files

- **Config & CI**: `.env.example`, `.github/workflows/ci-security-gate.yml`, `public/sw.js` (`nityadham-v3`), `scripts/db-seed.ts` (opt-in `SEED_E2E_USER` for isolated CI/E2E)
- **Security, Sessions & Middleware**: `src/middleware.ts`, `src/lib/security/session.ts`
- **Auth APIs**: `src/app/api/auth/login/route.ts`, `src/app/api/auth/register/route.ts`, `src/app/api/auth/me/route.ts`
- **Strict 401 Enforcement on User APIs**:
  - `src/app/api/scriptures/route.ts`, `src/app/api/scriptures/[slug]/route.ts`
  - `src/app/api/panchang/route.ts`, `src/app/api/festivals/route.ts`
  - `src/app/api/pujas/route.ts`, `src/app/api/pujas/[slug]/route.ts`
  - `src/app/api/mcp/route.ts` (session check moved ahead of JSON parsing)
  - `src/app/api/ai/conversations/route.ts`
  - `src/app/api/japamala/goals/route.ts`, `src/app/api/japamala/sessions/route.ts`
  - `src/app/api/nitya/bookmarks/route.ts`, `src/app/api/nitya/history/route.ts`, `src/app/api/nitya/playlists/route.ts`, `src/app/api/nitya/routines/route.ts`
  - `src/app/api/reminders/route.ts`
- **Clean LLM-Interpreted MCP & AI Companion**:
  - `src/lib/mcp/types.ts`, `src/lib/mcp/host.ts`
  - `src/lib/ai/orchestrator.ts`, `src/app/api/ai/chat/route.ts`
- **Authenticated User Pages**:
  - `src/app/(user)/layout.tsx` (Server Component auth gate)
  - `src/app/(user)/page.tsx` (`force-dynamic`)
  - `src/app/(user)/companion/page.tsx` (reuses `useCompanion()`)
  - `src/app/(user)/reader/[slug]/page.tsx` (wired to Global Companion & audio offset)
  - `src/app/(user)/settings/page.tsx` (verified account view, removed obsolete guest auth form)
  - `src/app/(user)/japamala/page.tsx`, `src/app/(user)/nitya/page.tsx`
  - `src/app/(user)/library/page.tsx`, `src/app/(user)/panchang/page.tsx`, `src/app/(user)/festivals/page.tsx`, `src/app/(user)/puja/[slug]/page.tsx`, `src/app/(user)/cards/page.tsx`
- **Tests**:
  - `tests/integration/backend.test.ts`
  - `tests/integration/security-audit.test.ts`
  - `tests/e2e/ecosystem.spec.ts`
  - `tests/e2e/audit-responsive-a11y.spec.ts`

## Deliverable Reports Added

- `AUTHENTICATION_IMPROVEMENTS.md`
- `MCP_RESPONSE_HANDLING.md`
- `GLOBAL_AI_COMPANION.md`
- `UI_UX_IMPROVEMENTS.md`
- `RESPONSIVENESS_TEST_REPORT.md`
- `REGRESSION_TEST_REPORT.md`
- `IMPLEMENTATION_CHANGELOG.md`
