# DATABASE_INTEGRITY_AUDIT.md

## Live Supabase PostgreSQL Hardening (`pmscddianradgvbvvpzh`)
Applied additive migration `supabase/migrations/0003_security_rls_and_indexes.sql` (`success: true`).

### Supabase Advisor Verification (Before → After)
| Advisor Check | Level | Before | After |
|---|---|---:|---:|
| `rls_disabled_in_public` | ERROR | 17 | **0** |
| `function_search_path_mutable` | WARN | 1 | **0** |
| `unindexed_foreign_keys` | INFO | 22 | **0** |
| `rls_enabled_no_policy` (intentional deny-all tables) | INFO | 21 | 32* |
| `unused_index` (new/low-traffic DB) | INFO | 24 | 46 |

*\*Tables with RLS enabled and zero permissive policies default to DENY ALL for PostgREST `anon`/`authenticated` clients, ensuring private user/session/admin/AI/MCP/bulk tables are unreachable from the browser while the server-side `pg` connection bypasses RLS and enforces RBAC.*

## Live PostgREST Exposure Check (Publishable Key)
- All **13 sensitive tables tested** (`user_sessions`, `admin_users`, `admin_sessions`, `admin_roles`, `audit_logs`, `platform_settings`, `ai_messages`, `ai_conversations`, `ai_tool_executions`, `mcp_execution_logs`, `bulk_jobs`, `bulk_job_items`, `users`) returned **0 rows**.
- Intentionally public catalog tables returned expected rows: `scriptures` = **12** published rows, `content_sources` = **9** rows.

## Integrity & Concurrency Controls
- **Audit Log Immutability:** Verified `UPDATE audit_logs` and `DELETE FROM audit_logs` fail with database trigger exception (`prevent_audit_log_mutation`, `search_path = public, pg_temp`).
- **Optimistic Locking:** Scripture updates enforce `expectedVersion` (`HTTP 409` on mismatch) and snapshot prior revisions to `scripture_versions`.
- **Safe Bulk Exports:** Replaced `SELECT *` with explicit per-entity safe columns.
- **UUID Validation:** Dynamic `[id]` routes reject non-UUID strings with `HTTP 400` before querying PostgreSQL.
