# Security Audit Report

**Standards Evaluated:** OWASP Top 10, OWASP ASVS, OWASP API Security Top 10.

## Summary
- **Dependency Vulnerabilities (`npm audit --omit=dev`):** `0 vulnerabilities`.
- **Hardcoded Secret Scan (`src/`, `public/`):** Zero live API keys, passwords, or JWTs found (two regex matches in `src/lib/bulk/parsers.ts` were verified as field-name/category validation logic, not credentials).
- **Security Headers (`src/middleware.ts`):** `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `HSTS` (production HTTPS), and `Cache-Control: no-store, private` on `/superadmin`, `/api/admin`, `/api/auth`, `/api/ai`, `/api/mcp`, `/api/nitya`, `/api/japamala`, `/api/reminders`, `/api/search`, `/api/user`, and `/api/sync`.
- **CSRF Protection (`src/lib/security/csrf.ts`):** Rejects cross-origin state-changing API calls (`403`), verified in both Playwright and Vitest.
- **SQL Injection Prevention:** Parameterized queries (`$1`, `$2`, ...) and strict sort allowlists across all API routes.
- **SSRF Protection (`src/lib/scriptures/external-discovery.ts`):** Explicit HTTPS-only hostname allowlist, no credentials/ports, `redirect: 'error'`, timeout & byte cap.
- **Supabase Security Advisor (`pmscddianradgvbvvpzh`):** Zero WARN/ERROR findings; `36` INFO `rls_enabled_no_policy` notices confirming default-deny for anon/direct PostgREST access.
- **Open Critical Risk:** `OPS-001` — default Superadmin password (`admin` / `admin@123`) still pending owner rotation + TOTP MFA enrollment.
