# Bulk Operations Audit

- **Supported Operations:** `bulk_create`, `bulk_update`, `bulk_delete`, `bulk_archive`, `bulk_restore`, `bulk_publish`, `bulk_unpublish`, `bulk_category`, `bulk_status`, `bulk_language`, `bulk_metadata`, `bulk_import` (CSV/JSON/XLSX), and `bulk_export` (CSV/JSON/XLSX).
- **Resilience & Safety:** Chunked execution, durable checkpoints (`last_checkpoint_offset`), idempotency keys (`UNIQUE`), per-record validation, partial-success reporting, pause/resume/cancel, failure retries, and mid-flight permission-revocation abort.
- **Verified Scale Evidence (`backend.test.ts` + `security-audit.test.ts`):**
  - 1, 10, 100, 1,000, and **10,000 records** imported cleanly with idempotency (`10,000` records completed in `2,818ms` in local Vitest PGlite run).
  - Pagination & status filtering added to `/api/admin/bulk/jobs` and `superadmin/bulk/page.tsx`.
- **Safe XLSX Parser:** Zero-dependency OOXML reader with zip-bomb and prototype-pollution defenses.
