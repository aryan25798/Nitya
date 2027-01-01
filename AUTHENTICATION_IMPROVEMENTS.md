# Authentication Improvements

## Summary of Changes

All guest, anonymous, and temporary user access paths have been removed from NityaDham. Every user-facing page and user API endpoint now requires a verified, authenticated account (`nd_user_session` cookie). The existing Superadmin authentication system (`nd_admin_session`) and credentials remain completely separate and unchanged.

## 1. Strict Authentication Architecture

### Supported Sign-In Methods
1. **Google OAuth 2.0 / OIDC (`PKCE S256`)**
   - `GET /api/auth/google` — generates a cryptographically random `state` and PKCE `code_verifier`, stores them in an `HttpOnly`, `SameSite=Lax` cookie (`nd_oauth_state`), and redirects to Google OAuth consent.
   - `GET /api/auth/google/callback` — validates `state`, exchanges the authorization code server-side using `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, verifies Google's ID token claims (`email_verified === true`), links or creates the user with `auth_provider = 'google'`, and issues a secure `HttpOnly` session cookie.
   - Fails cleanly with `?error=google_not_configured` if Google OAuth env vars are not yet configured.
2. **Email & Password with Mandatory Email Verification**
   - `POST /api/auth/register` — creates the user with `email_verified = FALSE` without issuing any session or cookie. Generates a 24-hour single-use hashed token stored in `email_verification_tokens` and dispatches a verification email via Resend (`src/lib/email/mailer.ts`).
   - `GET` / `POST /api/auth/verify-email` — validates and consumes the hashed token and sets `users.email_verified = TRUE`.
   - `POST /api/auth/resend-verification` — rate-limited, anti-enumeration endpoint to re-send a verification link.
   - `POST /api/auth/login` — blocks unverified email accounts with HTTP `403 { emailUnverified: true }`.
   - `POST /api/auth/forgot-password` — issues a 1-hour single-use hashed token stored in `password_reset_tokens`.
   - `POST /api/auth/reset-password` — updates password hash, marks email verified, and calls `revokeAllUserSessions(userId)` to immediately invalidate every active session.

### Database & Session Hardening
- Applied **`supabase/migrations/0004_auth_verification_and_oauth.sql`** to live Supabase (`pmscddianradgvbvvpzh`):
  - Added `auth_provider`, `google_sub`, and `avatar_url` columns to `users`.
  - Created `email_verification_tokens` and `password_reset_tokens` tables with `user_id` indexes and default-deny RLS.
- Updated `getUserFromToken()` in `src/lib/security/session.ts` to require `AND u.email_verified = TRUE`.
- Added `revokeAllUserSessions(userId)` for password resets and security revocations.

## 2. Complete Removal of Guest & Temporary Access

- **`src/middleware.ts`**: redirects unauthenticated visitors from all non-public user routes to `/login?next=...`, while keeping `/login`, `/register`, `/verify-email`, `/reset-password`, `/privacy`, `/terms`, `/api/auth/*`, `/api/health`, `/manifest.webmanifest`, `/sw.js`, `/superadmin*`, and `/api/admin*` open or independently gated. Sets `Cache-Control: no-store` on all user and admin API responses.
- **`src/app/(user)/layout.tsx`**: Server Component guard calling `getUserSession()` and redirecting to `/login` when unauthenticated.
- **API routes returning HTTP `401 Authentication required`** (all `guest: true` fallbacks removed):
  - `/api/scriptures`, `/api/scriptures/[slug]`
  - `/api/panchang`, `/api/festivals`, `/api/pujas`, `/api/pujas/[slug]`
  - `/api/ai/chat`, `/api/ai/conversations`
  - `/api/mcp` (session checked *before* JSON body parsing)
  - `/api/japamala/goals`, `/api/japamala/sessions`
  - `/api/nitya/bookmarks`, `/api/nitya/history`, `/api/nitya/playlists`, `/api/nitya/routines`
  - `/api/reminders`, `/api/auth/me`
- **`src/lib/mcp/types.ts` & `src/lib/mcp/host.ts`**: removed `'guest'` from `ActorContext['actorType']` and denied every MCP tool invocation missing `userId` or `adminId`.
- **`public/sw.js` (`nityadham-v3`)**: caches only static immutable assets (`/_next/static/`, `/icons/`, `/manifest.webmanifest`). Never caches HTML navigations, `/superadmin*`, or any `/api/*` endpoint.

## 3. Preserved Superadmin Authentication

- Existing Superadmin credentials (`admin` / `admin@123`) were **not** altered, reset, or duplicated.
- Superadmin uses a completely separate cookie (`nd_admin_session`) and login flow (`/superadmin/login`).
- Regular user registration cannot assign administrative roles.
- Playwright E2E verified that Superadmin continues to log in cleanly.

## 4. Non-Destructive Legacy Guest Data Plan (Live Supabase)

Pre-migration audit of live Supabase (`pmscddianradgvbvvpzh`):
- `total_users`: `0`
- `verified_users`: `0`
- `unverified_users`: `0`
- `total_admins`: `5`
- `guest_conversations`: `3` (unassociated legacy anonymous conversations)
- `user_conversations`: `0`, `playlists`: `0`, `routines`: `0`, `japamala_sessions`: `0`

**Retention & Recovery Plan**:
- The 3 legacy `guest_conversations` rows were **not** deleted and were **not** converted into verified accounts.
- Because they have no `user_id` or email identity, they remain inaccessible to all ordinary users under strict auth.
- Authorized Superadmins may review them via `/superadmin/ai/conversations` (with audit justification) and archive or purge them after retention review.

## 5. Required Environment Variables for Full Production Activation

To enable live Google OAuth sign-in and outgoing verification/reset emails in production (Vercel), configure:

| Variable | Purpose |
| --- | --- |
| `GOOGLE_CLIENT_ID` | Google OAuth 2.0 Client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth 2.0 Client Secret |
| `RESEND_API_KEY` | Resend API key for email verification & password reset links |
| `EMAIL_FROM` | Verified sender address (e.g., `NityaDham <noreply@yourdomain.com>`) |

Until these are set, the app degrades safely: Google Sign-In shows a clear configuration notice on `/login`, and email registration keeps new accounts inactive (`email_verified = FALSE`) without leaking verification tokens.
