# Bulk Operations Reliability Report

## Key Fixes

1. **RFC 4180 Multiline CSV Parser ([`src/lib/bulk/parsers.ts`](src/lib/bulk/parsers.ts))**
   - Replaced naive `\r?\n` line splitting with `parseCsvRecords()`, a state-machine parser handling quoted multi-line Devanagari/Sanskrit prayers, embedded commas, escaped double quotes (`""`), CRLF/LF/CR endings, and UTF-8 BOM stripping.
   - Enforces a `10 MB` max import size (`MAX_IMPORT_BYTES`).
   - Preserves rich prayer fields: `original_text`, `verses`, `transliteration`, `meaning_en`, `meaning_hi`, `meaning_hinglish`, `meaning_sa`, `copyright_info`, `duration_minutes`, `publication_status`, and `verification_status`.
   - Keeps required `slug` strict so malformed CSV rows missing `slug` are caught during validation (`tests/unit/core.test.ts` verified).

2. **Truthful Duplicate Accounting ([`src/lib/bulk/engine.ts`](src/lib/bulk/engine.ts))**
   - Fixed fast-batch import queries to use `RETURNING slug` alongside `ON CONFLICT (slug) DO NOTHING`, ensuring duplicate rows are accurately classified as `skipped` instead of falsely counted as `succeeded`.

3. **Transactional Rich Scripture Imports & Safe Bulk Deletes**
   - When imported scripture rows contain `original_text` or `verses`, the engine executes a transactional scripture + verses + translations path so partial records are rolled back on failure.
   - `bulk_delete` on `scriptures` detaches `nitya_entries.scripture_slug = NULL` inside a transaction before deleting records, preserving user snapshots.

4. **Export Column Alignment**
   - Corrected `safeExportColumnsFor('festivals')` (`festival_date`, `tithi_name`, `description`) and `safeExportColumnsFor('puja_guides')` (`overview`).
   - All 6 bulk-exportable entities were verified against real schema columns in integration tests.

5. **Zero-Dependency XLSX Safety**
   - XLSX imports continue to route through `readXlsxBuffer()` with zip-bomb and prototype-pollution defenses.

## Verification Evidence

- `tests/integration/prayer-upload-crud-integrity.test.ts`: verified RFC 4180 multiline Devanagari CSV parsing, bulk import with verses + duplicate-skip truthfulness, and bulk export of all 6 entities (including `festivals` and `puja_guides`).
- Existing `npx vitest run` suite passed `88/88` tests including the 10,000-record bulk import test (`7873ms`) and AES-256-GCM backup/restore.
