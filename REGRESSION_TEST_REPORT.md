# Regression Test Report

## 1. Automated Verification Summary

| Check | Command / Scope | Result |
| --- | --- | --- |
| TypeScript check | `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) |
| Unit & Integration tests | `vitest run` (`DATABASE_URL=pglite`, `PGLITE_DATA_DIR=.local/audit-pgdata`, `AI_PROVIDER=none`) | **PASS** — **5/5 files, 58/58 tests** |
| Production build | `npm run build` (`next build`, Next.js 16.5.3 Turbopack) | **PASS** — 57/57 static pages + all dynamic routes |
| Playwright E2E — Security & A11y | `tests/e2e/audit-responsive-a11y.spec.ts` | **PASS** — **5/5 tests** |
| Playwright E2E — Full Ecosystem | `tests/e2e/ecosystem.spec.ts` | **PASS** — **3/3 tests** |
| Playwright E2E — Strict Auth & Global Companion | `tests/e2e/auth-global-companion.spec.ts` (re-run after `/api/mcp` auth-first fix) | **PASS** — **4/4 tests** |

**Total Playwright E2E**: **12 / 12 passed** (0 failed).

## 2. Key Verified Security & Product Requirements

- **Strict Auth Gate**: Unauthenticated `GET /` redirects (`307`/`302`) to `/login`. Unauthenticated `GET /api/scriptures`, `GET /api/panchang`, `POST /api/ai/chat`, and `POST /api/mcp` return HTTP **`401`**.
- **Email Verification Enforcement**: `tests/integration/auth-mcp-upgrade.test.ts` verified that unverified accounts (`email_verified = FALSE`) are rejected by `getUserFromToken()` even when a session row exists, verified accounts succeed, single-use hashed verification tokens match properly, and `revokeAllUserSessions()` invalidates all active sessions immediately.
- **Clean Natural-Language MCP Handling**: Both Vitest and Playwright verified zero leakage of `MCP Tool`, `SUCCESS`, `search_scriptures`, `get_scripture`, `"toolName"`, or raw JSON in normal user transcripts. Structured `references` links render cleanly.
- **Global Companion Context**: Verified opening on `/reader/hanuman-chalisa` displays `Context: Hanuman Chalisa`, answers cleanly, closes, and persists cleanly across routes.
- **Preserved Superadmin Credentials**: Verified `admin` / `admin@123` continues to authenticate cleanly on `/superadmin/login` and access CRUD, Bulk, MCP, RBAC, and Audit pages.
- **Security Headers & CSRF**: Verified `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy` with `frame-ancestors 'none'`, cross-origin `POST /api/auth/login` → `403`, and malformed JSON → `400`.
- **Service Worker Privacy (`nityadham-v3`)**: Verified `/sw.js` excludes `/superadmin`, `/api/`, and HTML navigations from Cache Storage.
- **Core Web Vitals (local production build, isolated PGlite)**:
  - `ttfbMs`: `43`
  - `domInteractiveMs`: `123`
  - `loadMs`: `124`
  - `fcpMs`: `144`
  - `transferBytes`: `11383`

## 3. Defects Caught & Fixed During Regression Testing

1. **`POST /api/mcp` parsed JSON before checking authentication** (returned `400` instead of `401` for unauthenticated malformed requests): Fixed by moving `getUserSession()` before `req.json()` in `src/app/api/mcp/route.ts`, then rebuilt and re-verified (`401`).
2. **Playwright strict-mode locator mismatch**: `getByLabel('Password')` matched both `#login-password` and the `Show password` toggle button; updated E2E specs to use `getByLabel('Password', { exact: true })`.
3. **Test fixtures missing `email_verified = TRUE` / valid provenance enum**: Updated `tests/integration/security-audit.test.ts` and `tests/integration/auth-mcp-upgrade.test.ts` to match the hardened schema.
