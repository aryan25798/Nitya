# Transaction and Concurrency Report

## Transactional Boundaries (`db.transaction`)

| Operation | File | Atomicity Guarantee |
|---|---|---|
| Create scripture + verses + transliterations + translations + optional audio | `src/app/api/admin/scriptures/route.ts` (`POST`) | Single transaction; any validation, duplicate verse #, or DB constraint error rolls back the entire creation so zero partial prayers are committed. |
| Update scripture metadata + version snapshot | `src/app/api/admin/scriptures/[id]/route.ts` (`PATCH`) | Single transaction writes `scripture_versions` snapshot and updates `scriptures` only when `version = expectedVersion`. |
| Delete scripture + preserve Personal Nitya | `src/app/api/admin/scriptures/[id]/route.ts` (`DELETE`) | Single transaction sets `nitya_entries.scripture_slug = NULL` before cascading delete on `scriptures`. |
| Upsert verse + IAST + 4 translations | `src/app/api/admin/scriptures/[id]/verses/route.ts` (`POST`) | Single transaction commits verse row, `latin_iast` transliteration, and `en`/`hi`/`hinglish`/`sa` translations together. |
| Rich bulk scripture import | `src/lib/bulk/engine.ts` | Transactional scripture + verses + translations import when `original_text` or `verses` are supplied. |
| Bulk scripture delete | `src/lib/bulk/engine.ts` | Single transaction detaches `nitya_entries.scripture_slug = NULL` before deleting scripture records. |
| Orphan repair | `src/lib/integrity/orphan-diagnostics.ts` | Single transaction executes selected repair actions atomically; rolls back on error. |

## Concurrency Controls

- **Optimistic locking** (`expectedVersion`): `PATCH /api/admin/scriptures/[id]` compares `cur.version !== parsed.data.expectedVersion`, returning `409 Conflict` with `currentVersion` and logging `scripture.update_conflict` if another admin edited the record concurrently.
- **Database uniqueness enforcement**: Duplicate scripture slugs map PostgreSQL `23505` to `409 Conflict` (verified live during E2E retry against `e2e-test-surya-stuti`).
- **UI double-submit protection**: `submittingCreate` lock disables repeated create submissions while a request is in flight.
- **Safe upsert semantics**: `POST /api/admin/scriptures/[id]/verses` uses `ON CONFLICT (scripture_id, verse_number) DO UPDATE` and increments `version = scripture_verses.version + 1`.

## Verification Evidence

- Mid-transaction rollback explicitly tested and passed in `tests/integration/prayer-upload-crud-integrity.test.ts` (zero partial rows left on failure).
- Duplicate-slug `409 Conflict` verified both in integration tests and directly in Playwright E2E retry prior to adding per-run `RUN_ID`.
