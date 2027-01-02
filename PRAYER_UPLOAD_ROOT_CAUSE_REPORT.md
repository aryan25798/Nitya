# Prayer Upload Root Cause Report

## Summary

Superadmin prayer creation and upload previously failed or silently dropped data across both single-record and bulk workflows. All root causes were traced end-to-end across the UI, API validation, transaction boundaries, bulk parsers, and relational schema, and remediated without modifying existing Superadmin credentials or destructive live database data.

## Confirmed Root Causes

1. **Opaque Slug & Validation Failures (`POST /api/admin/scriptures`)**
   - Required a strict raw `slug` regex with no auto-slugify from `title`.
   - Returned generic `400 Invalid scripture data` responses instead of field-level messages.
   - Did not map PostgreSQL constraint codes (`23505` unique violation → `409 Conflict`, `23514` check violation → `400 Bad Request`).

2. **Incomplete Superadmin Creation Form (`src/app/(superadmin)/superadmin/(protected)/scriptures/page.tsx`)**
   - The previous 5-field form lacked prayer body text, structured verses, transliteration (IAST), Hindi/English/Hinglish/Sanskrit meanings, `.txt`/`.md`/`.json` file upload, audio asset linking, and several scripture categories.
   - Forced every newly created item into `draft` without allowing authorized administrators to publish directly (`scriptures.publish`).

3. **Missing Transactional Atomicity**
   - `POST /api/admin/scriptures` could not atomically create a scripture alongside its verses, transliterations, translations, and optional audio asset.
   - `POST /api/admin/scriptures/[id]/verses` executed multiple sequential writes outside `db.transaction()`, risking partial commits if a translation or transliteration write failed.

4. **Bulk Parser Data Loss & Multiline Corruption (`src/lib/bulk/parsers.ts`)**
   - Previous CSV parsing split input on `\r?\n` before honoring quoted fields, shattering multi-line Devanagari/Sanskrit prayers and verses.
   - Silenced/dropped fields including `original_text`, `verses`, `transliteration`, `meaning_en`, `meaning_hi`, `meaning_hinglish`, `meaning_sa`, `copyright_info`, `duration_minutes`, `publication_status`, and `verification_status`.

5. **Bulk Engine Schema Mismatch & Duplicate Misreporting (`src/lib/bulk/engine.ts`)**
   - `safeExportColumnsFor('festivals')` referenced non-existent columns (`event_date`, `lunar_tithi`, `significance`) instead of `festival_date`, `tithi_name`, `description`.
   - `safeExportColumnsFor('puja_guides')` referenced non-existent column `summary` instead of `overview`.
   - Fast-batch bulk import used `ON CONFLICT (slug) DO NOTHING` without `RETURNING slug`, misreporting skipped duplicate rows as `succeeded`.

6. **Referential Lifecycle Gap on Delete**
   - Deleting a scripture did not detach `nitya_entries.scripture_slug` references, leaving dangling slugs on user Personal Nitya snapshots with no diagnostic or repair tool.

## Remediations Applied

- Upgraded [`src/app/api/admin/scriptures/route.ts`](src/app/api/admin/scriptures/route.ts) with auto-slugify, all 13 categories, full metadata, raw `originalText` auto-split or structured `verses[]` + IAST + 4-language meanings, optional HTTPS `audioAsset`, `scriptures.publish` enforcement, duplicate verse guard, PostgreSQL error mapping, and a single `db.transaction()`.
- Wrapped [`src/app/api/admin/scriptures/[id]/verses/route.ts`](src/app/api/admin/scriptures/[id]/verses/route.ts) `POST` in `db.transaction()` with `isValidUuid(id)` and parent existence check (`404`).
- Wrapped [`src/app/api/admin/scriptures/[id]/route.ts`](src/app/api/admin/scriptures/[id]/route.ts) `DELETE` in `db.transaction()` to preserve Personal Nitya snapshots (`nitya_entries.scripture_slug = NULL`) before cascading scripture deletion.
- Created [`src/app/api/admin/scriptures/parse-file/route.ts`](src/app/api/admin/scriptures/parse-file/route.ts) (safe UTF-8 `.txt`/`.md`/`.json` parser, 2 MB cap, executable magic-byte rejection, BOM stripping).
- Created [`src/app/api/admin/scriptures/[id]/audio/route.ts`](src/app/api/admin/scriptures/[id]/audio/route.ts) (`GET`/`POST`/`DELETE` with HTTPS + audio extension validation and audit logging).
- Rebuilt [`src/app/(superadmin)/superadmin/(protected)/scriptures/page.tsx`](src/app/(superadmin)/superadmin/(protected)/scriptures/page.tsx) with auto-slugify, all 13 categories, file upload, publication status selector, Devanagari prayer input, IAST & meanings, optional HTTPS audio URL, double-submit lock, form state preservation on error, Audio Assets modal, and Integrity Check modal (`role="dialog"`, `aria-modal="true"`).

## Verification

- `npm run typecheck`: `0` errors.
- `npx vitest run`: `10/10` test files, `88/88` tests passed (including `tests/integration/prayer-upload-crud-integrity.test.ts`).
- `npm run build`: `64/64` routes compiled cleanly.
- `npx playwright test tests/e2e/prayer-upload-crud.spec.ts` (against isolated PGlite server on port `3106`): `1 passed (8.3s)` (confirmed `201` on creation, visible in table, Integrity Check modal opens & closes, `ConfirmDialog` delete returns `200` and removes row). Duplicate-slug protection (`409 Conflict`) was also directly observed on retry prior to adding per-run `RUN_ID` uniqueness.
