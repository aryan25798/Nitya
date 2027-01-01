# Backup and Recovery

- **Database Backups**: Enable Supabase automated daily backups and Point-in-Time Recovery (PITR) for production PostgreSQL.
- **Content Export Backups**: Administrators can trigger on-demand `CSV`, `JSON`, or `XLSX` bulk exports from `/superadmin/bulk` before executing large updates or deletes.
- **Interrupted Bulk Jobs**: Jobs checkpoint `last_checkpoint_offset` after every chunk. Use `Resume` to continue pending items or `Retry Failed` to re-run only failed items without duplicating succeeded records.
- **Offline Client Recovery**: If IndexedDB quota is exceeded or corrupted, `src/lib/offline/idb.ts` falls back gracefully and users can reset local cache from `/settings` without affecting cloud data.
