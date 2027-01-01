# Privacy and Data Retention

- **Data Minimization**: Guest users can read scriptures, maintain My Nitya routines, and use Japamala completely locally in IndexedDB without creating an account.
- **Secret Scrubbing**: Conversation persistence and bulk exports automatically strip `password_hash`, `mfa_secret`, `token_hash`, and API key patterns.
- **Privileged AI Inspection**: Reading a user's AI conversation via `/api/admin/ai/conversations/[id]` requires `conversations.read` permission plus a mandatory `reason` string (≥5 characters), logged permanently to `audit_logs`.
- **Retention Policies**: Configurable in `platform_settings` (`retention.audit_days`: default 365, `retention.conversation_days`: default 90).
- **Account Deletion**: Admins with `users.suspend`/`users.delete` can mark accounts `pending_deletion`, immediately revoking active sessions.
