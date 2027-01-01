# Bulk Operation Design

Implemented in `src/lib/bulk/{types,parsers,exporter,engine}.ts` and exposed via `/api/admin/bulk/*` and `/superadmin/bulk`.

## Workflow

1. **Selection**: Supports explicit `ids` mode OR server-side `filter` mode with `excludeIds` so large selections never load into browser memory.
2. **Preview (`POST /api/admin/bulk/preview`)**: Calculates exact affected count, returns sample rows, flags destructive confirmation, and detects dual-approval threshold (`bulk.dual_approval_threshold`, default 500).
3. **Job Creation (`createBulkJob`)**: Deduplicates by `idempotency_key` and batch-inserts `bulk_job_items` (500 rows/query).
4. **Chunked Processing (`processBulkJob`)**: Executes configurable chunks (`chunk_size`, default 50), updating `last_checkpoint_offset` and counts after each chunk.
5. **Live RBAC Re-Check**: Calls `checkAdminPermissionLive()` before every chunk. If the initiating admin loses permission mid-flight, the job halts cleanly and logs an audit event.
6. **Recovery Controls**: `pause`, `resume`, `cancel`, `approve` (dual-admin verification rejecting self-approval), and `retry_failures` (resets ONLY `failed` items back to `pending`, never duplicating `succeeded` items).
7. **Imports & Exports**: Supports CSV, JSON, and XLSX with UTF-8 BOM stripping, column mapping, duplicate detection, dry-run validation, PII scrubbing (`password_hash`, `mfa_secret`, `token_hash`), and 24-hour export expiration.
