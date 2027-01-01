# AUTHENTICATION_AUTHORIZATION_AUDIT.md

## Authentication Controls Verified
- **Password Hashing:** `scrypt` (`N=16384, r=8, p=1`, random 16-byte salt, `crypto.timingSafeEqual`). Verified in `tests/integration/security-audit.test.ts`.
- **Session Storage:** Opaque 32-byte random tokens (`base64url`); only SHA-256 `token_hash` is persisted in `user_sessions` and `admin_sessions`.
- **Cookie Security:** `nd_user_session` (`HttpOnly`, `SameSite=Lax`, `Secure` in production); `nd_admin_session` (`HttpOnly`, **`SameSite=Strict`**, `Secure` in production).
- **Session Expiration & Revocation:** Expired sessions (`expires_at <= NOW()`) and revoked sessions (`revoked_at IS NOT NULL`) are rejected immediately at DB lookup.
- **Immediate Suspension Enforcement (`FIND-008` fixed):** Suspending/revoking an admin via `/api/admin/security` now revokes all active rows in `admin_sessions`.

## RBAC Matrix Tested (All 5 Roles)
Verified via live DB permission lookups in `tests/integration/security-audit.test.ts`:
| Role | Allowed (Verified) | Denied (Verified) |
|---|---|---|
| `superadmin` | `roles.manage`, `bulk.delete`, all 24 permissions | — |
| `content_admin` | `scriptures.publish`, `scriptures.create/update` | `users.export`, `ai.configure`, `bulk.delete` |
| `user_support_admin` | `users.suspend`, `users.read` | `roles.manage`, `conversations.read` |
| `ai_ops_admin` | `ai.configure`, `mcp.manage` | `users.suspend`, `scriptures.delete` |
| `read_only_auditor` | `audit.read`, `users.read`, `scriptures.read` | `scriptures.update`, `bulk.execute`, `users.suspend` |

## Cross-User Isolation (IDOR)
- Verified User B and Guest cannot read or append messages to User A's AI conversation (`ConversationAccessError` / HTTP 403).
- Verified `GET /api/ai/conversations/[id]` scopes strictly by `user_id = $2`.
- Verified `PATCH`/`DELETE /api/reminders/[id]` and `DELETE /api/nitya/playlists` scope strictly by `user_id`.

## Open Operational Blocker
- Default live Superadmin credentials (`admin` / `admin@123`) were set per owner's initial setup request. **Must be rotated to a strong unique password and TOTP MFA enrolled prior to commercial launch.**
