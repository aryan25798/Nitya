# Superadmin Security Audit

- **Credentials Preserved:** Existing Superadmin credentials (`admin` / `admin@123`) remain untouched and verified working across all E2E suites.
- **Critical Launch Blocker (`OPS-001`):** Before public launch, rotate the default password and enroll TOTP MFA on `/superadmin/security`.
- **RBAC Enforcement:** 5 roles and 24 permissions enforced server-side via `requireAdmin()`. Tested across horizontal/vertical privilege escalation scenarios in `security-audit.test.ts` (23/23 passed).
- **Audited User & Conversation Access:**
  - `/api/admin/users/[id]` now includes `nityaEntries` and `sankalpas` (`FIND-AUDIT-002`) alongside playlists, routines, and Japamala sessions, and writes an immutable `user.inspect_profile` audit log.
  - `/api/admin/ai/conversations/[id]` requires an explicit audit justification reason (minimum 5 characters) before returning transcripts.
- **Immutable Audit Trail:** PostgreSQL trigger `trg_audit_logs_immutable` blocks `UPDATE` and `DELETE` on `audit_logs` (`backend.test.ts`).
