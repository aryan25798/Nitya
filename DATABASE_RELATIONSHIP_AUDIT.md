# Database Relationship Audit

## Schema & Migrations Inventory

Synced migrations under `supabase/migrations/`:

1. `0001_initial_schema.sql` — Core relational schema (users, admins, RBAC permissions, scriptures, verses, translations, transliterations, audio_assets, scripture_versions, puja_guides, festivals, playlists, playlist_items, routines, routine_steps, bookmarks, reading_history, bulk_jobs, audit_logs, mcp_servers).
2. `0002_rls_policies.sql` — Initial Row-Level Security policies.
3. `0003_security_rls_and_indexes.sql` — Hardened RLS and operational indexes.
4. `0004_auth_verification_and_oauth.sql` — `auth_provider`, `google_sub`, `avatar_url`, `email_verification_tokens`, `password_reset_tokens` with default-deny RLS.
5. `0005_multilingual_preferences_and_search.sql` — Multilingual user preferences and search support (`en`, `hi`, `hinglish`, `sa`).
6. `0006_structured_nitya_entries.sql` — Structured `nitya_entries` table supporting verified scripture references, AI-composed prayers, and user-created devotional content.
7. `0007_sankalpas_and_query_indexes.sql` — `sankalpas` table and 7 composite/partial query indexes.

## Key Parent-Child & Referential Lifecycle Relationships

| Parent Entity | Dependent / Child Entity | Lifecycle Policy |
|---|---|---|
| `scriptures` | `scripture_verses` | Cascade delete with parent scripture inside `DELETE /api/admin/scriptures/[id]` transaction. |
| `scripture_verses` | `translations`, `transliterations` | Cascade delete with parent verse; atomic upsert inside `POST /api/admin/scriptures/[id]/verses` transaction. |
| `scriptures` | `audio_assets` | Linked via `scripture_id` (`ON DELETE` cascade); validated on `POST /api/admin/scriptures/[id]/audio`. |
| `scriptures` | `scripture_versions` | Versioned snapshots created inside `PATCH /api/admin/scriptures/[id]` transaction on optimistic-locked updates. |
| `scriptures` | `nitya_entries` (soft ref `scripture_slug`) | **Preserved snapshot**: `DELETE /api/admin/scriptures/[id]` and bulk scripture delete explicitly run `UPDATE nitya_entries SET scripture_slug = NULL` before deleting the scripture so user-saved content is never lost. |
| `scriptures` | `bookmarks`, `reading_history`, `playlist_items`, `routine_steps` | Nullable foreign references checked and repaired via [`src/lib/integrity/orphan-diagnostics.ts`](src/lib/integrity/orphan-diagnostics.ts). |
| `users` | `nitya_entries`, `sankalpas`, `bookmarks`, `reading_history`, `playlists`, `routines`, `reminders`, `ai_conversations` | Scoped strictly to authenticated user; erased on account deletion. |

## Verified Column Corrections

In [`src/lib/bulk/engine.ts`](src/lib/bulk/engine.ts), `safeExportColumnsFor` was aligned with the actual table columns:
- `festivals`: `festival_date`, `tithi_name`, `description` (replacing invalid `event_date`, `lunar_tithi`, `significance`).
- `puja_guides`: `overview` (replacing invalid `summary`).

## Diagnostics & Verification

- Automated integration suite `tests/integration/prayer-upload-crud-integrity.test.ts` verified foreign-key behavior, bulk export of all 6 entities (including `festivals` and `puja_guides`), mid-transaction rollback, and orphan detection/repair preserving `nitya_entries` snapshots.
