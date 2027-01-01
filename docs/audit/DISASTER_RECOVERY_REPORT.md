# DISASTER_RECOVERY_REPORT.md

## Executed Controlled Backup & Restore Test
Executed inside `tests/integration/security-audit.test.ts` (isolated in-memory PGlite DB, synthetic record `dr-synthetic-test`):
1. Inserted synthetic scripture record (`dr-synthetic-test`).
2. Captured logical JSON snapshot (`SELECT id, slug, title, category, original_language, verification_status, publication_status`).
3. Simulated accidental deletion (`DELETE FROM scriptures WHERE slug = 'dr-synthetic-test'`); verified **0 rows**.
4. Restored record from snapshot using `ON CONFLICT (id) DO NOTHING`.
5. Verified restored title matched `DR Test Scripture` with **100% integrity**.
6. **Measured test RTO:** `< 5,000 ms` (single-record synthetic logical restore).

## Live Supabase Backup Caveat
- Live project `nityadham` (`pmscddianradgvbvvpzh`) is currently on the **Supabase Free Tier**, which does **not** guarantee Point-in-Time Recovery (PITR) or long-term automated backup retention suitable for commercial SLAs.
- Before commercial launch, either upgrade to a tier with automated daily backups + PITR or schedule encrypted off-site `pg_dump` backups with periodic restore drills.

## Target RPO / RTO (Pre-Launch Objectives)
| Scenario | Target RPO | Target RTO | Recovery Procedure |
|---|---|---|---|
| Accidental content deletion | `< 1 hr` (with PITR) / `24 hr` (daily dump) | `< 30 min` | Restore from `scripture_versions` snapshot or backup |
| Failed DB migration | `0` (additive reviewed SQL) | `< 15 min` | Roll forward / apply tested reverse SQL |
| Compromised admin account | Immediate | `< 5 min` | Suspend in `/superadmin/security` (revokes all `admin_sessions`), rotate credentials, inspect `audit_logs` |
| AI provider outage | `0` | Immediate | `orchestrator.ts` falls back to direct verified MCP tool lookup or configured secondary provider |
| Interrupted bulk import | `0` (durable checkpoint) | `< 5 min` | Resume job or `retry_failures` from `/superadmin/bulk` |
