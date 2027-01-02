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


---

## Full-Platform UI/UX Transformation (Dual-Portal Redesign)

*Status: Verified locally (`typecheck`, Vitest 66/66, `next build` 59/59, Playwright 17/17 + 16-viewport visual QA). Not yet pushed or deployed.*

### Added Files
- `src/config/brand.ts` — centralized `BRAND_CONFIG` and `BRAND_ASSET_REGISTRY` (strict real logo policy)
- `src/components/ui/BrandMark.tsx` — typographic NityaDham wordmark (`user` / `admin` variants, `compact` mode)
- `src/components/ui/BrandLogos.tsx` — official 4-color `GoogleBrandMark` SVG + typographic `ProviderBadge`
- `src/components/ui/Primitives.tsx` — shared `PageHeader`, `StatusBadge`, `EmptyState`, `LoadingSkeleton`
- `tests/e2e/visual-qa-16vp.spec.ts` — 16-viewport (`320px–2560px`) responsive & screenshot QA spec

### Modified Files
- **Design System**: `tailwind.config.ts`, `src/app/globals.css` (Warm Ivory/Parchment Day mode, Temple Stone Evening mode, scoped `.admin-portal` Warm Obsidian & Antique Brass theme)
- **User Portal**: `src/components/user/UserShell.tsx` (collapsible Sanctuary Rail + dynamic `/reader/*` breadcrumb), `src/app/(public)/layout.tsx` (responsive header compaction), `src/app/(public)/login/page.tsx`, `src/app/(public)/register/page.tsx`, `src/app/(user)/page.tsx` (`.manuscript-frame`), `src/app/(user)/reader/[slug]/page.tsx` (reading progress bar + Focus Reading toggle)
- **Superadmin Portal**: `src/components/admin/AdminShell.tsx`, `src/app/(superadmin)/superadmin/login/page.tsx` (corner language selector, full tagline), `src/app/(superadmin)/superadmin/(protected)/page.tsx` (8 clickable KPI `<Link>` cards), `scriptures/page.tsx`, `users/page.tsx`, `audit/page.tsx` (responsive `md:hidden` mobile cards), `ai/providers/page.tsx` (`ProviderBadge`)
- **E2E Tests**: `tests/e2e/ecosystem.spec.ts` & `tests/e2e/multilingual.spec.ts` (scoped table locators after adding responsive mobile cards)

### Transformation Deliverables Added / Updated
- `DESIGN_AUDIT.md`
- `BRAND_IDENTITY_AND_ASSET_GUIDELINES.md`
- `NEW_DESIGN_SYSTEM.md`
- `USER_PORTAL_REDESIGN_REPORT.md`
- `SUPERADMIN_PORTAL_REDESIGN_REPORT.md`
- `RESPONSIVE_DESIGN_REPORT.md`
- `ACCESSIBILITY_REPORT.md`
- `FRONTEND_PERFORMANCE_REPORT.md`
- `VISUAL_QA_REPORT.md`
- `IMPLEMENTATION_CHANGELOG.md`


---

## Final UI/UX Engineering & Card-Elimination Transformation

*Status: Verified locally (`typecheck`, Vitest 66/66, `next build` 59/59, Playwright **17/17 passed**). Running locally at `http://localhost:3000`. Not pushed or deployed.*

### Key Modified Files
- `src/components/user/PraharHomeStrip.tsx` (removed 3 mini-cards → inline hairline Sadhana status bar)
- `src/app/(user)/page.tsx` (`items-center` hero alignment + flush Spotlight folio)
- `src/app/(user)/panchang/page.tsx` (interactive 7-day Lunar Week Strip + expandable provenance `<details>` + `pb-16`)
- `src/app/(user)/nitya/page.tsx` (open hairline routines ledger + flush tonal Sankalpa panel)
- `src/app/(user)/settings/page.tsx` (5 cards → numbered 2-column hairline preferences sheet)
- `src/app/(user)/puja/[slug]/page.tsx` (open header + sticky Samagri ledger + numbered Vidhi steps)
- `src/app/(user)/companion/page.tsx` & `src/components/user/GlobalCompanion.tsx` (open-prose transcript + Temple Stone & Brass floating pill)
- `src/app/(superadmin)/superadmin/(protected)/{scriptures,users,audit}/page.tsx` (Brass Ledger headers & underline search)
- `tests/e2e/audit-responsive-a11y.spec.ts` & `tests/e2e/visual-qa-16vp.spec.ts`

### Deliverables Added / Updated
- `UI_UX_AUDIT.md`, `LAYOUT_AND_COMPOSITION_GUIDELINES.md`, `DESIGN_SYSTEM.md`, `COMPONENT_ALIGNMENT_REPORT.md`, `RESPONSIVE_DESIGN_REPORT.md`, `VISUAL_QA_REPORT.md`, `IMPLEMENTATION_CHANGELOG.md`


---

## Prayer Upload, CRUD Reliability & Referential Integrity Upgrade

*Status: Verified locally (`typecheck`, Vitest `88/88`, `next build` `64/64`, Playwright E2E `1/1`, live `/api/health` healthy on Supabase Postgres). Uncommitted — not yet pushed or deployed.*

### Added Files
- `src/app/api/admin/scriptures/[id]/audio/route.ts` — `GET`/`POST`/`DELETE` CRUD for `audio_assets` with strict HTTPS + extension validation and audit logging.
- `src/app/api/admin/scriptures/parse-file/route.ts` — Safe UTF-8 `.txt`/`.md`/`.json` multipart/JSON prayer file parser (`2 MB` limit, executable magic-byte rejection, BOM stripping).
- `src/lib/integrity/orphan-diagnostics.ts` — 7-check read-only orphan diagnostics and audited transactional safe repair preserving `nitya_entries` snapshots.
- `src/app/api/admin/integrity/route.ts` — RBAC-protected `GET` diagnostics (`Cache-Control: private, no-store`) and `POST` dry-run/audited repair (`settings.manage`).
- `tests/integration/prayer-upload-crud-integrity.test.ts` — 5 integration tests covering RFC 4180 multiline Devanagari CSV, bulk import/export truthfulness across all 6 entities, mid-transaction rollback, and orphan diagnostics/repair.
- `tests/e2e/prayer-upload-crud.spec.ts` — Idempotent Playwright E2E test for Superadmin prayer creation, table verification, Integrity Check dialog, and `ConfirmDialog` deletion.

### Modified Files
- `src/app/api/admin/scriptures/route.ts` — Atomic `db.transaction()` creation with auto-slugify, all 13 categories, raw/structured verses + IAST + 4-language meanings + optional audio, `scriptures.publish` enforcement, PG error mapping (`23505→409`, `23514→400`), and `audio_stats` CTE in `GET`.
- `src/app/api/admin/scriptures/[id]/route.ts` — Atomic `DELETE` transaction detaching `nitya_entries.scripture_slug = NULL` before cascading scripture deletion (`preservedNityaSnapshots`).
- `src/app/api/admin/scriptures/[id]/verses/route.ts` — Wrapped `POST` verse + transliteration + 4-language translation upsert in `db.transaction()` with `isValidUuid(id)` and parent check (`404`).
- `src/lib/bulk/parsers.ts` — Added RFC 4180 `parseCsvRecords()` preserving quoted multi-line Devanagari/Sanskrit prayers and rich prayer fields while keeping required `slug` strict.
- `src/lib/bulk/engine.ts` — Fixed `festivals`/`puja_guides` export columns, `RETURNING slug` duplicate-skip accounting, transactional rich scripture import, and safe bulk delete snapshot preservation.
- `src/app/(superadmin)/superadmin/(protected)/scriptures/page.tsx` — Rebuilt Create form (auto-slugify, all 13 categories, file upload, publish toggle, Devanagari prayer text, IAST & meanings, optional audio URL, double-submit lock, error state preservation), added Audio Assets modal and accessible Integrity Check modal (`role="dialog"`, `aria-modal="true"`, labelled close button).

### Deliverable Reports Added
- `PRAYER_UPLOAD_ROOT_CAUSE_REPORT.md`
- `DATABASE_RELATIONSHIP_AUDIT.md`
- `CRUD_RELIABILITY_REPORT.md`
- `BULK_OPERATIONS_RELIABILITY_REPORT.md`
- `ORPHAN_DATA_AND_INTEGRITY_REPORT.md`
- `FILE_UPLOAD_RELIABILITY_REPORT.md`
- `TRANSACTION_AND_CONCURRENCY_REPORT.md`
- `SECURITY_AND_AUTHORIZATION_REPORT.md`
- `PERFORMANCE_OPTIMIZATION_REPORT.md`
- `END_TO_END_TEST_REPORT.md`
- `IMPLEMENTATION_CHANGELOG.md` (updated)
