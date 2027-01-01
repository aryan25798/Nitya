# Database Design

Schema source of truth: `supabase/migrations/0001_initial_schema.sql` and `supabase/migrations/0002_rls_policies.sql`.

## 42 Core PostgreSQL Tables

- **Identity & Auth**: `users`, `user_profiles`, `user_preferences`, `user_sessions`, `admin_roles`, `admin_permissions`, `admin_role_permissions`, `admin_users`, `admin_sessions`.
- **Sacred Content & Provenance**: `content_sources`, `scriptures`, `scripture_versions`, `scripture_verses`, `translations`, `transliterations`, `content_verification_records`, `audio_assets`.
- **Personal Spiritual Features**: `playlists`, `playlist_items`, `routines`, `routine_steps`, `routine_completions`, `bookmarks`, `reading_history`, `japamala_sessions`, `japamala_goals`, `reminders`.
- **Almanac & Worship**: `festivals`, `panchang_records`, `puja_guides`, `puja_steps`.
- **AI & MCP Telemetry**: `ai_conversations`, `ai_messages`, `ai_tool_executions`, `mcp_server_registry`, `mcp_execution_logs`.
- **Bulk Operations**: `bulk_jobs`, `bulk_job_items`, `bulk_job_failures`.
- **Audit & Configuration**: `audit_logs`, `platform_settings`, `schema_migrations`.

## Integrity & Concurrency Controls

- **Optimistic Locking**: `version` columns on `scriptures`, `scripture_verses`, `users`, `admin_users`, `playlists`, `routines`, `festivals`, `puja_guides`. Concurrent edits return `409 Conflict`.
- **Audit Immutability**: PostgreSQL trigger `trg_audit_logs_immutable` executes `prevent_audit_log_mutation()`, raising an exception on any `UPDATE` or `DELETE` against `audit_logs`.
- **Supabase RLS**: `0002_rls_policies.sql` enables Row-Level Security on all user, content, admin, audit, and bulk tables, allowing public `SELECT` only on `publication_status = 'published'` content.
