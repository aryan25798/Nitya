import { getDb } from '@/lib/db/client';

export interface OrphanDiagnosticsReport {
  checkedAt: string;
  totalIssues: number;
  counts: {
    nityaEntriesWithDeletedScriptureSlug: number;
    playlistItemsWithNullScripture: number;
    routineStepsWithMissingScripture: number;
    bookmarksWithDeletedScripture: number;
    readingHistoryWithDeletedScripture: number;
    publishedScripturesWithoutVerses: number;
    staleIncompleteBulkJobs: number;
  };
  samples: {
    nityaEntriesWithDeletedScriptureSlug: Array<{ id: string; title: string; scripture_slug: string }>;
    playlistItemsWithNullScripture: Array<{ id: string; scripture_slug: string; title_snapshot: string }>;
    publishedScripturesWithoutVerses: Array<{ id: string; slug: string; title: string }>;
  };
}

export type RepairAction =
  | 'detach_deleted_nitya_slugs'
  | 'clean_broken_bookmarks'
  | 'clean_broken_reading_history'
  | 'clean_broken_playlist_items';

export async function runOrphanDiagnostics(): Promise<OrphanDiagnosticsReport> {
  const db = getDb();

  const [
    nityaSlugOrphans,
    playlistOrphans,
    routineOrphans,
    bookmarkOrphans,
    historyOrphans,
    emptyPublished,
    staleJobs,
  ] = await Promise.all([
    db.query<{ id: string; title: string; scripture_slug: string }>(
      `SELECT ne.id, ne.title, ne.scripture_slug
       FROM nitya_entries ne
       LEFT JOIN scriptures s ON s.slug = ne.scripture_slug
       WHERE ne.scripture_slug IS NOT NULL AND s.id IS NULL
       LIMIT 50`
    ),
    db.query<{ id: string; scripture_slug: string; title_snapshot: string }>(
      `SELECT id, scripture_slug, title_snapshot
       FROM playlist_items
       WHERE scripture_id IS NULL
       LIMIT 50`
    ),
    db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM routine_steps
       WHERE scripture_slug IS NOT NULL AND scripture_id IS NULL`
    ),
    db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM bookmarks WHERE scripture_id IS NULL`
    ),
    db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM reading_history WHERE scripture_id IS NULL`
    ),
    db.query<{ id: string; slug: string; title: string }>(
      `SELECT s.id, s.slug, s.title
       FROM scriptures s
       LEFT JOIN scripture_verses v ON v.scripture_id = s.id
       WHERE s.publication_status = 'published' AND v.id IS NULL
       LIMIT 50`
    ),
    db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM bulk_jobs
       WHERE status IN ('pending', 'running') AND updated_at < NOW() - INTERVAL '1 hour'`
    ),
  ]);

  const counts = {
    nityaEntriesWithDeletedScriptureSlug: nityaSlugOrphans.rows.length,
    playlistItemsWithNullScripture: playlistOrphans.rows.length,
    routineStepsWithMissingScripture: Number(routineOrphans.rows[0]?.count || 0),
    bookmarksWithDeletedScripture: Number(bookmarkOrphans.rows[0]?.count || 0),
    readingHistoryWithDeletedScripture: Number(historyOrphans.rows[0]?.count || 0),
    publishedScripturesWithoutVerses: emptyPublished.rows.length,
    staleIncompleteBulkJobs: Number(staleJobs.rows[0]?.count || 0),
  };

  const totalIssues = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return {
    checkedAt: new Date().toISOString(),
    totalIssues,
    counts,
    samples: {
      nityaEntriesWithDeletedScriptureSlug: nityaSlugOrphans.rows.slice(0, 10),
      playlistItemsWithNullScripture: playlistOrphans.rows.slice(0, 10),
      publishedScripturesWithoutVerses: emptyPublished.rows.slice(0, 10),
    },
  };
}

export async function repairOrphans(options: {
  dryRun: boolean;
  actions: RepairAction[];
}): Promise<{
  dryRun: boolean;
  affected: Record<string, number>;
  after: OrphanDiagnosticsReport;
}> {
  const db = getDb();
  const affected: Record<string, number> = {};

  if (options.dryRun) {
    const diag = await runOrphanDiagnostics();
    for (const act of options.actions) {
      if (act === 'detach_deleted_nitya_slugs') affected[act] = diag.counts.nityaEntriesWithDeletedScriptureSlug;
      if (act === 'clean_broken_bookmarks') affected[act] = diag.counts.bookmarksWithDeletedScripture;
      if (act === 'clean_broken_reading_history') affected[act] = diag.counts.readingHistoryWithDeletedScripture;
      if (act === 'clean_broken_playlist_items') affected[act] = diag.counts.playlistItemsWithNullScripture;
    }
    return { dryRun: true, affected, after: diag };
  }

  await db.transaction(async (tx) => {
    for (const act of options.actions) {
      if (act === 'detach_deleted_nitya_slugs') {
        const res = await tx.query(
          `UPDATE nitya_entries ne
           SET scripture_slug = NULL, updated_at = NOW()
           WHERE ne.scripture_slug IS NOT NULL
             AND NOT EXISTS (SELECT 1 FROM scriptures s WHERE s.slug = ne.scripture_slug)`
        );
        affected[act] = res.rowCount;
      } else if (act === 'clean_broken_bookmarks') {
        const res = await tx.query(`DELETE FROM bookmarks WHERE scripture_id IS NULL`);
        affected[act] = res.rowCount;
      } else if (act === 'clean_broken_reading_history') {
        const res = await tx.query(`DELETE FROM reading_history WHERE scripture_id IS NULL`);
        affected[act] = res.rowCount;
      } else if (act === 'clean_broken_playlist_items') {
        const res = await tx.query(`DELETE FROM playlist_items WHERE scripture_id IS NULL`);
        affected[act] = res.rowCount;
      }
    }
  });

  const after = await runOrphanDiagnostics();
  return { dryRun: false, affected, after };
}
