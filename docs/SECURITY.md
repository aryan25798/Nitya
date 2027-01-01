# Security Architecture

- **Password Storage**: `crypto.scryptSync` (N=16384, r=8, p=1) with 16-byte random salt and `crypto.timingSafeEqual` verification.
- **MFA**: RFC 6238 TOTP generator/verifier for privileged administrator accounts.
- **Session Isolation**: Completely separate `nd_user_session` and `nd_admin_session` HTTP-only `SameSite=Lax` cookies backed by hashed tokens (`SHA-256`) in separate PostgreSQL tables with instant revocation support.
- **HTTP Security Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-DNS-Prefetch-Control: off`.
- **Rate Limiting**: Sliding-window limiter applied to login, registration, AI chat, and MCP tool domains.
- **CSRF**: Origin/host validation helper (`src/lib/security/csrf.ts`).
- **AI/MCP Hardening**: Prompt-injection detection, secret redaction, strict Zod schema validation, tool allowlist, DB-backed disablement, and zero raw SQL/shell/filesystem exposure.
- **Audit Immutability**: PostgreSQL trigger prevents `UPDATE`/`DELETE` on `audit_logs`.
