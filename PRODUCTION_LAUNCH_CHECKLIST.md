# Production Launch Checklist

## Mandatory Before Public Launch
- [ ] **Rotate default Superadmin password** (`admin` / `admin@123`) on live Supabase and enroll **TOTP MFA** (`/superadmin/security`). *(`OPS-001` — currently blocking launch)*
- [ ] Verify live `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `OPENAI_API_KEY`/`GEMINI_API_KEY`, and `ALLOW_INSECURE_COOKIES` is **unset / false** in Vercel Production.
- [ ] Configure shared Redis (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) for multi-instance rate limiting (`OPS-003`).
- [ ] Enable Supabase PITR or activate GitHub Actions `scheduled-backup.yml` with encryption key secret (`OPS-004`).
- [ ] Complete India DPDP Act 2023 legal review (Privacy Notice, Grievance Officer, vendor DPAs) (`OPS-005`).
- [ ] Run manual live smoke test of Google OAuth sign-in, Resend email verification/reset, and live OpenAI/Gemini multi-turn AI Companion discovery.
- [ ] Approve release branch commit, `git push`, and Vercel production deploy (then monitor `/api/health`).

## Verified Ready in Codebase
- [x] `npm run typecheck` — `0` errors
- [x] `npm audit --omit=dev` — `0` vulnerabilities
- [x] `npx vitest run` — `9/9` files, `83/83` tests passed
- [x] `npm run build` — `62/62` routes compiled
- [x] `npx playwright test` — `17/17` E2E tests passed (16 viewports, WCAG 2.2 AA, CWV, SW privacy, auth, multilingual, Global AI Companion, Superadmin)
- [x] Live Supabase migrations `0001`–`0007` synced
- [x] AES-256-GCM encrypted backup & restore verified
- [x] Rollback procedure: revert commit on Vercel & restore pre-deploy encrypted DB snapshot if needed
