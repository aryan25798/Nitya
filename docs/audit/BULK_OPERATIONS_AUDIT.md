# BULK_OPERATIONS_AUDIT.md

## Security & Integrity Improvements Implemented
1. **Entity-Specific RBAC (`FIND-004`):** Added `requiredPermissionsForBulk(op, entity)` requiring BOTH bulk permission (`bulk.execute`/`bulk.delete`) AND entity permission (`users.export`, `users.suspend`, `scriptures.publish`, `panchang.manage`, `pujas.manage`, etc.) across preview, create, action (including dual-approval), export download, and live chunk execution.
2. **Eliminated Vulnerable `xlsx@0.18.5` (`FIND-005`):** Replaced with zero-dependency `src/lib/bulk/xlsx-codec.ts` featuring:
   - Zip-bomb protection (`MAX_DECOMPRESSED_BYTES = 25 MB`).
   - Prototype pollution defense (`__proto__`, `constructor`, `prototype` stripped; `Object.create(null)` row objects).
   - Safe bounded XML parsing without catastrophic regexes.
3. **Explicit Safe Export Columns (`FIND-010`):** Replaced `SELECT * FROM ${table}` with explicit per-entity safe columns; `users` export verified never to contain `password_hash` or `scrypt:`.
4. **CSV & XLSX Formula Injection Defense (`FIND-011`):** Cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are prefixed with `'`.
5. **SQL Branch Cleanup (`FIND-014`):** `bulk_publish` explicitly branches on `target_entity === 'scriptures'`.
6. **Input Bounds:** `ids` and `excludeIds` capped at `10,000` UUIDs.

## Executed Bulk Test Evidence
- **Scale tests (Vitest, isolated PGlite):**
  - `1` record import: **PASS**
  - `10` records import: **PASS**
  - `100` records import: **PASS**
  - `1,000` records import: **PASS**
  - `10,000` records import (`tests/integration/backend.test.ts`): **PASS (`1,755 ms`)**
- **Partial failure & independent retry:** 5 records with simulated failures at indexes 1 & 3 → `partially_completed` (3 succeeded, 2 failed) → `retryFailedBulkItems()` reset only 2 rows → re-run `completed` (5 succeeded, 0 failed, zero duplicates).
- **Safe `users` export:** JSON output confirmed absent of `password_hash` and `scrypt:`.
- **XLSX round-trip:** Passed with `xlsx-codec.ts`.
