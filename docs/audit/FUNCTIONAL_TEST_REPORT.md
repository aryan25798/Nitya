# FUNCTIONAL_TEST_REPORT.md

## Scope
End-to-end verification of User Platform and Superadmin Portal journeys executed via Vitest (`45/45` passed) and Playwright Chromium (`8/8` passed) against an isolated local production Next.js server backed by `.local/audit-pgdata` (PGlite). Live Supabase was kept free of synthetic write pollution.

## Verified Functional Journeys
| Domain | Journey Verified | Result | Evidence |
|---|---|---|---|
| Guest & Sacred Library | Browse catalog, search, filter, open `/reader/hanuman-chalisa`, view Hindi meaning | **PASS** | `tests/e2e/ecosystem.spec.ts` |
| Reader & Audio / Offline | Toggle offline reading mode, scripture metadata/translations | **PASS** | `tests/e2e/ecosystem.spec.ts` |
| Japamala | Tactile bead counter, undo, mala completion logic, persistence | **PASS** | `tests/unit/core.test.ts` + E2E |
| Panchang & Festivals | City/date calculation, Tithi/Nakshatra/Rahu Kaal/Abhijit Muhurat, festival list | **PASS** | `tests/unit/core.test.ts` + E2E |
| Guided Pujas & Verse Cards | Browse `/puja`, open detail steps/samagri, render shareable `/cards` generator | **PASS** | `tests/e2e/ecosystem.spec.ts` |
| Auth & Sessions | Register, login, invalid credentials, logout, expired session, suspension | **PASS** | `tests/integration/security-audit.test.ts` |
| AI Companion & MCP | Prompt guardrail, direct MCP tool execution, cross-user conversation IDOR block, SQLi defense | **PASS** | `tests/integration/security-audit.test.ts` |
| Superadmin Portal | Redirect unauthenticated access to `/superadmin/login`, login, inspect CRUD, Bulk, MCP, Audit | **PASS** | `tests/e2e/ecosystem.spec.ts` |
| Bulk CRUD Engine | 1/10/100/1,000/10,000 imports, safe `users` export, partial failure retry, XLSX round-trip | **PASS** | `tests/integration/backend.test.ts` + `security-audit.test.ts` |

## Limitations & Manual Verification Still Recommended
- External cross-browser manual testing on Safari (macOS/iOS), Firefox, and Android Chrome was not executed in this Windows Chromium environment.
- Live Google OAuth flow is not configured in `.env`.
- Multi-device real-time conflict testing should be repeated against staging Supabase PostgreSQL prior to launch.
