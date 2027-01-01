# PRODUCTION_LAUNCH_CHECKLIST.md

**Current Status:** **NOT READY FOR COMMERCIAL LAUNCH** until all unchecked `[ ]` external/operational items below are completed.

## Completed During Audit & OPS Hardening
- [x] RLS enabled on **42/42** live Supabase public tables (`rls_disabled_in_public = 0`)
- [x] `prevent_audit_log_mutation` `search_path` hardened (`function_search_path_mutable = 0`)
- [x] **22/22** foreign-key covering indexes created (`unindexed_foreign_keys = 0`)
- [x] Cross-user AI conversation IDOR fixed and regression-tested (`FIND-002`)
- [x] CSRF origin enforcement, CSP, HSTS, and `SameSite=Strict` admin cookie active (`FIND-003`, `FIND-006`)
- [x] Vulnerable `xlsx@0.18.5` removed and replaced with zero-dep safe OOXML codec (`FIND-005`)
- [x] Upgraded to **`next@16.5.3`**, **`zod@4.6.7`**, and **`@modelcontextprotocol/sdk@1.32.3`** — **`npm audit --omit=dev` = 0 vulnerabilities** (`OPS-002`)
- [x] Entity-specific RBAC enforced across all bulk endpoints and chunk workers (`FIND-004`)
- [x] Safe export column projection and CSV/XLSX formula neutralization verified (`FIND-010`, `FIND-011`)
- [x] Service Worker `nityadham-v2` excludes all private/non-catalog API routes (`FIND-007`)
- [x] Distributed Upstash Redis REST rate limiter (`checkRateLimitAsync`) with graceful fallback (`OPS-003`)
- [x] Runtime error reporter (`reportError`), `error.tsx`, `global-error.tsx`, and enriched `/api/health` (`OPS-003`)
- [x] CI/CD security gate (`.github/workflows/ci-security-gate.yml`), uptime monitor (`uptime-monitor.yml`), `vercel.json` (`bom1`), and clean initial Git commit (`OPS-003`)
- [x] AES-256-GCM encrypted off-site backup/restore engine, CLI (`db:backup`, `db:restore`), and daily GitHub workflow (`OPS-004`)
- [x] India DPDP Act 2023 `/privacy`, `/terms`, registration consent, `GET /api/auth/export`, `DELETE /api/auth/account`, and `docs/DPDP_DPA_CHECKLIST.md` (`OPS-005`)
- [x] Automated Vitest (**48/48**) and Playwright (**8/8**) suites passing against isolated DB on Next.js 16.5.3
- [x] Zero horizontal overflow verified across **11 viewports (`320px`–`2560px`)** including `/privacy` and `/terms`

## Pending External / Owner Actions Before Public Commercial Launch
- [ ] **Rotate Superadmin credentials** (`admin` / `admin@123`) on live Supabase and enroll **TOTP MFA** (`OPS-001` — deferred by owner)
- [ ] Push Git repo to remote, deploy to Vercel/host, and set production secrets (`DATABASE_URL`, `SESSION_SECRET`, `ADMIN_SESSION_SECRET`, `BACKUP_ENCRYPTION_KEY`, optional `UPSTASH_REDIS_REST_*`, `ERROR_ALERT_WEBHOOK_URL`, `PRODUCTION_URL`)
- [ ] Designate Grievance Officer (`NEXT_PUBLIC_GRIEVANCE_OFFICER_*`) and complete legal counsel review & vendor DPAs ([DPDP_DPA_CHECKLIST.md](../DPDP_DPA_CHECKLIST.md))
- [ ] Execute distributed staging `k6` load test & manual NVDA/VoiceOver + physical iOS/Android QA
