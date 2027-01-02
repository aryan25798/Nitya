# Orphan Data and Integrity Report

## New Diagnostics & Repair Subsystem

- **Core module**: [`src/lib/integrity/orphan-diagnostics.ts`](src/lib/integrity/orphan-diagnostics.ts)
- **Protected API**: [`src/app/api/admin/integrity/route.ts`](src/app/api/admin/integrity/route.ts)
- **Admin UI**: Integrity Check modal in [`src/app/(superadmin)/superadmin/(protected)/scriptures/page.tsx`](src/app/(superadmin)/superadmin/(protected)/scriptures/page.tsx)

## Checked Integrity Categories

`runOrphanDiagnostics()` performs 7 parallel read-only checks against live tables:

1. `nityaEntriesWithDeletedScriptureSlug` — `nitya_entries` rows referencing a non-existent `scriptures.slug` (capped at 50 rows / 10 samples).
2. `playlistItemsWithNullScripture` — `playlist_items` rows with `scripture_id IS NULL` (capped at 50 rows / 10 samples).
3. `routineStepsWithMissingScripture` — `routine_steps` rows with `scripture_slug IS NOT NULL AND scripture_id IS NULL`.
4. `bookmarksWithDeletedScripture` — `bookmarks` rows with `scripture_id IS NULL`.
5. `readingHistoryWithDeletedScripture` — `reading_history` rows with `scripture_id IS NULL`.
6. `publishedScripturesWithoutVerses` — published `scriptures` with zero child `scripture_verses` (capped at 50 rows / 10 samples).
7. `staleIncompleteBulkJobs` — `bulk_jobs` stuck in `pending`/`running` for more than 1 hour.

## Safe Transactional Repair

`repairOrphans({ dryRun, actions })`:
- Defaults to `dryRun: true` so administrators preview exact affected counts before mutating data.
- Executes live repairs inside a single `db.transaction()`:
  - `detach_deleted_nitya_slugs`: sets `scripture_slug = NULL` (preserving user prayer snapshots!).
  - `clean_broken_bookmarks`: deletes bookmarks with `scripture_id IS NULL`.
  - `clean_broken_reading_history`: deletes history entries with `scripture_id IS NULL`.
  - `clean_broken_playlist_items`: deletes playlist items with `scripture_id IS NULL`.
- Re-runs diagnostics after repair and writes an `integrity.repair` audit log entry when `dryRun: false`.

## Prevention on Delete

Both `DELETE /api/admin/scriptures/[id]` and bulk `bulk_delete` on `scriptures` detach `nitya_entries.scripture_slug = NULL` atomically before deleting the parent scripture, preventing new dangling slug references from being created.

## Verification Evidence

- Verified in `tests/integration/prayer-upload-crud-integrity.test.ts` (orphan detection + safe repair preserving `nitya_entries` snapshots).
- Verified in Playwright E2E `tests/e2e/prayer-upload-crud.spec.ts` (Integrity Check modal opens, renders diagnostics, and closes cleanly via labelled button).
