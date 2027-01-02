# End-to-End Test Report

## Executed Verification Matrix

| Suite / Command | Target | Result | Evidence |
|---|---|---|---|
| `npm run typecheck` | Full TypeScript codebase | **PASSED** | `0` errors |
| `npx vitest run` | Unit & integration tests (isolated PGlite) | **PASSED** | `10/10` files, `88/88` tests passed (`31.08s`) — includes `tests/integration/prayer-upload-crud-integrity.test.ts` (5 tests: RFC 4180 multiline Devanagari CSV, bulk import w/ verses & duplicate skip truthfulness, bulk export of all 6 entities incl. `festivals` & `puja_guides`, mid-transaction rollback, orphan detection & safe repair preserving `nitya_entries`), 10k bulk import (`7873ms`), and AES-256-GCM backup/restore |
| `npm run build` | Next.js 16.5.3 Turbopack production build | **PASSED** | `64/64` routes compiled cleanly (re-verified after Integrity Check modal `role="dialog"` accessibility edit) |
| `npx playwright test tests/e2e/prayer-upload-crud.spec.ts` | Isolated PGlite server (`http://127.0.0.1:3106`) | **PASSED** | `1 passed (8.3s)` — Superadmin login → open Scriptures → create published prayer with Devanagari text & English meaning (`201`) → visible in table → open & close Integrity Check modal (`role="dialog"`) → delete via `ConfirmDialog` (`200`) → removed from table |
| Live `/api/health` check | Live `.env` server (`http://127.0.0.1:3000` → Supabase `pmscddianradgvbvvpzh`) | **PASSED** | `{"status":"healthy","database":"postgres","supabaseConnected":true,"latencyMs":515,"errorCount":0}` |

## Test Failures Encountered & Fixed During Verification

1. **Missing `role="dialog"` on Integrity Check Modal**
   - First Playwright run created the prayer (`201`) and opened the Integrity Check modal, then timed out trying to close it via `getByRole('dialog')`.
   - **Fix**: Added `role="dialog"`, `aria-modal="true"`, and `aria-label="Close integrity diagnostics"` in `src/app/(superadmin)/superadmin/(protected)/scriptures/page.tsx`, rebuilt (`npm run build`), and updated the test selector.
2. **Test Retry Duplicate-Slug Conflict (`409`)**
   - Second Playwright run hit `409 Conflict` because the first run left `e2e-test-surya-stuti` in the temp DB — confirming server-side duplicate protection.
   - **Fix**: Scoped test title/slug with a unique per-run `RUN_ID` (`Date.now().toString(36)`). Third run passed cleanly.

## Environment Hygiene

- Temporary isolated E2E server on port `3106` was stopped after testing.
- Temporary `.pglite-e2e-prayer/` directory was deleted and verified removed (`Test-Path` returned `False`).
- Live Supabase (`pmscddianradgvbvvpzh`) was **never** targeted by destructive tests.
- Live `.env` server is running on `http://127.0.0.1:3000` and healthy.
