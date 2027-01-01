# Authentication & Authorization Audit

- **Zero Guest / Anonymous Access:** Unauthenticated visitors to `/` redirect to `/login`; all user APIs return `401`. Verified via Playwright (`auth-global-companion.spec.ts`) and live `curl`/PowerShell probes.
- **Verified Email Enforcement:** Email/password accounts with `email_verified = FALSE` are blocked from accessing `(user)` routes and APIs (`auth-mcp-upgrade.test.ts`).
- **Google OAuth & Account Deletion (`FIND-AUDIT-001` FIXED):**
  - Updated `src/app/api/auth/account/route.ts` so Google OAuth users can erase their account using `confirmPhrase === 'DELETE MY ACCOUNT'` without a local password, while email/password users remain strictly required to supply their current password (`403` on mismatch).
  - Updated `src/app/(user)/settings/page.tsx` to hide the password field when `authProvider === 'google'`.
  - Added explicit deletion of `nitya_entries` and `sankalpas` inside the erasure transaction.
- **RBAC & Admin Isolation:** Separate `admin_sessions` cookie (`nd_admin_session`) and `requireAdmin(<permission>)` server-side enforcement across all `/api/admin/*` endpoints. Cross-user IDOR tests pass (`security-audit.test.ts`, `companion-discovery-nitya.test.ts`, `platform-crud-pagination-search.test.ts`).
- **Preserved Credentials:** Existing Superadmin credentials (`admin` / `admin@123`) were NOT modified; verified functional in Playwright (`auth-global-companion.spec.ts`, `ecosystem.spec.ts`, `multilingual.spec.ts`).
