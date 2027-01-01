# DEPLOYMENT_AUDIT.md

## Security Headers & Edge Middleware (`src/middleware.ts`)
Verified live on `http://127.0.0.1:3000`:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`
- `X-DNS-Prefetch-Control: off`
- `Content-Security-Policy`: `default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https://*.supabase.co https://api.openai.com https://generativelanguage.googleapis.com; media-src 'self' blob: https:; worker-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains` (active automatically when `NODE_ENV=production` and `ALLOW_INSECURE_COOKIES !== 'true'`).
- `Cache-Control: no-store, no-cache, must-revalidate, private` on `/superadmin`, `/api/admin`, and `/api/auth`.

## Environment & Secret Hygiene
- `.env` is ignored by `.gitignore`; secret scan across `src/`, `public/`, `docs/`, `scripts/`, `supabase/` found **0 hardcoded credentials**.
- Production build (`npm run build`) succeeded cleanly across **52 routes** with zero TypeScript errors.

## Missing Production Infrastructure (Launch Blockers)
1. **No initial Git commit** or branch protection configured.
2. **No CI/CD pipeline** (`.github/workflows/*`) enforcing `typecheck`, `vitest`, `playwright`, `npm audit`, and secret scanning before deploy.
3. **No production HTTPS domain / hosting deployment** provisioned yet (`ALLOW_INSECURE_COOKIES` must NEVER be set in production).
4. **No external error monitoring, uptime checks, or alerting** (e.g., Sentry / OpenTelemetry / log drain).
5. **In-memory rate limiting** (`src/lib/security/rate-limit.ts`) is single-instance; production multi-instance deployments require a shared store (e.g., Upstash Redis / WAF edge rate limiting).
