import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMemoryDb, getDb, setDbForTests } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { hashPassword, newId } from '@/lib/security/password';
import { parseRawImportData, validateScriptureImportRows } from '@/lib/bulk/parsers';
import { createBulkJob, processBulkJob } from '@/lib/bulk/engine';
import { repairOrphans, runOrphanDiagnostics } from '@/lib/integrity/orphan-diagnostics';
import { saveNityaEntry } from '@/lib/nitya/entries';

describe('Prayer Upload, Transactional CRUD, Bulk Reliability & Orphan Integrity', () => {
  let memDb: Awaited<ReturnType<typeof createMemoryDb>> | undefined;
  let adminId: string;
  let userId: string;

  beforeAll(async () => {
    memDb = await createMemoryDb();
    setDbForTests(memDb);
    await runMigrations(memDb, false);
    const db = getDb();

    const roleId = newId();
    const permCodes = [
      'bulk.execute', 'bulk.delete', 'scriptures.read', 'scriptures.create',
      'scriptures.update', 'scriptures.publish', 'scriptures.delete',
      'users.read', 'users.export', 'panchang.manage', 'pujas.manage', 'playlists.read',
    ];
    await db.query(
      `INSERT INTO admin_roles (id, name, display_name, is_system) VALUES ($1, 'superadmin', 'Superadmin', TRUE)`,
      [roleId]
    );
    for (const code of permCodes) {
      const pid = newId();
      await db.query(`INSERT INTO admin_permissions (id, code, category) VALUES ($1, $2, 'test')`, [pid, code]);
      await db.query(`INSERT INTO admin_role_permissions (role_id, permission_id) VALUES ($1, $2)`, [roleId, pid]);
    }

    adminId = newId();
    await db.query(
      `INSERT INTO admin_users (id, email, password_hash, display_name, role_id, status)
       VALUES ($1, 'admin', $2, 'Test Admin', $3, 'active')`,
      [adminId, await hashPassword('admin@123'), roleId]
    );

    userId = newId();
    await db.query(
      `INSERT INTO users (id, email, password_hash, email_verified, status)
       VALUES ($1, 'integrity.user@example.com', $2, TRUE, 'active')`,
      [userId, await hashPassword('UserPass!23')]
    );

    // Seed one festival & one puja guide for export schema verification
    await db.query(
      `INSERT INTO festivals (id, slug, name, festival_date, category, tithi_name, description, publication_status)
       VALUES ($1, 'test-diwali', 'Diwali', '2027-10-29', 'festival', 'Amavasya', 'Festival of lights', 'published')`,
      [newId()]
    );
    await db.query(
      `INSERT INTO puja_guides (id, slug, title, deity, duration_minutes, difficulty, overview, preparation, publication_status)
       VALUES ($1, 'test-ganesh-puja', 'Ganesh Puja', 'Ganesha', 30, 'beginner', 'Traditional Ganesh invocation', 'Prepare the altar and diya.', 'published')`,
      [newId()]
    );
  });

  afterAll(async () => {
    setDbForTests(undefined);
    await memDb?.close();
  });

  it('parses RFC 4180 multi-line quoted Devanagari CSV prayers without shattering rows', () => {
    const csv = [
      'slug,title,category,deity,original_language,original_text,meaning_en,publication_status',
      '"durga-chalisa","Durga Chalisa","chalisa","Maa Durga","Awadhi","नमो नमो दुर्गे सुख करनी।\nनमो नमो अम्बे दुःख हरनी।","Salutations to Goddess Durga, giver of peace.","published"',
      '"bad row","","invalid_cat","Shiva","Sanskrit","ॐ","Bad","published"',
    ].join('\n');

    const parsed = parseRawImportData('csv', csv);
    expect(parsed.rows).toHaveLength(2);
    expect(String(parsed.rows[0]!.original_text)).toContain('\n');

    const validation = validateScriptureImportRows(parsed.headers, parsed.rows, {}, new Set(), 'csv');
    expect(validation.validRows).toHaveLength(1);
    expect(validation.invalidRows).toHaveLength(1);
    expect(validation.validRows[0]!.mapped.original_text).toContain('नमो नमो अम्बे');
    expect(validation.validRows[0]!.mapped.meaning_en).toBe('Salutations to Goddess Durga, giver of peace.');
    expect(validation.validRows[0]!.mapped.publication_status).toBe('published');
  });

  it('bulk imports multi-line prayer WITH verses/meanings atomically and reports duplicate skips honestly', async () => {
    const items = [
      {
        slug: 'durga-stuti-bulk',
        title: 'Durga Stuti',
        category: 'stotram',
        deity: 'Maa Durga',
        original_language: 'Sanskrit',
        original_text: 'या देवी सर्वभूतेषु शक्तिरूपेण संस्थिता।',
        transliteration: 'Yā devī sarvabhūteṣu śaktirūpeṇa saṁsthitā.',
        meaning_en: 'Salutations to the Goddess who abides in all beings as power.',
        meaning_hi: 'जो देवी सभी प्राणियों में शक्ति रूप से स्थित हैं।',
        publication_status: 'published',
        verification_status: 'published',
      },
    ];

    const { job } = await createBulkJob({
      idempotencyKey: 'bulk-durga-1',
      operationType: 'bulk_import',
      targetEntity: 'scriptures',
      adminId,
      adminEmail: 'admin',
      selectionSpec: { mode: 'ids', ids: [] },
      importItems: items,
    });
    const done1 = await processBulkJob(job.id);
    expect(done1.succeeded_count).toBe(1);
    expect(done1.skipped_count).toBe(0);

    const db = getDb();
    const verses = await db.query(
      `SELECT v.original_text, tl.transliterated_text
       FROM scripture_verses v
       JOIN scriptures s ON s.id = v.scripture_id
       LEFT JOIN transliterations tl ON tl.verse_id = v.id
       WHERE s.slug = 'durga-stuti-bulk'`
    );
    expect(verses.rows).toHaveLength(1);
    expect((verses.rows[0] as { transliterated_text: string }).transliterated_text).toContain('Yā devī');

    // Re-submit duplicate via fast-batch path (no original_text) and verify it is counted as SKIPPED, NOT succeeded!
    const { job: dupJob } = await createBulkJob({
      idempotencyKey: 'bulk-durga-dup-fast',
      operationType: 'bulk_import',
      targetEntity: 'scriptures',
      adminId,
      adminEmail: 'admin',
      selectionSpec: { mode: 'ids', ids: [] },
      importItems: [
        { slug: 'durga-stuti-bulk', title: 'Durga Stuti Dup', category: 'stotram', original_language: 'Sanskrit' },
        { slug: 'unique-new-mantra', title: 'Unique Mantra', category: 'mantra', original_language: 'Sanskrit' },
      ],
    });
    const done2 = await processBulkJob(dupJob.id);
    expect(done2.succeeded_count).toBe(1);
    expect(done2.skipped_count).toBe(1);
  });

  it('exports ALL 6 entities cleanly including festivals and puja_guides (SQL column regression fix)', async () => {
    for (const entity of ['scriptures', 'users', 'festivals', 'puja_guides', 'playlists', 'routines'] as const) {
      const { job } = await createBulkJob({
        idempotencyKey: `export-check-${entity}`,
        operationType: 'bulk_export',
        targetEntity: entity,
        adminId,
        adminEmail: 'admin',
        selectionSpec: { mode: 'filter', filters: {} },
        exportFormat: 'json',
      });
      const done = await processBulkJob(job.id);
      expect(done.status).toBe('completed');
      const expRes = await getDb().query<{ export_data: string | null }>(
        'SELECT export_data FROM bulk_jobs WHERE id = $1',
        [job.id]
      );
      const exportData = expRes.rows[0]?.export_data;
      expect(exportData).toBeTruthy();
      const parsed = JSON.parse(exportData!);
      expect(Array.isArray(parsed)).toBe(true);
      if (entity === 'festivals') {
        expect(parsed[0].festival_date).toBe('2027-10-29');
      }
      if (entity === 'puja_guides') {
        expect(parsed[0].overview).toContain('Ganesh');
      }
    }
  });

  it('rolls back mid-transaction failure leaving zero partial scripture or verse rows', async () => {
    const db = getDb();
    const badId = newId();
    await expect(
      db.transaction(async (tx) => {
        await tx.query(
          `INSERT INTO scriptures (id, slug, title, category, original_language, publication_status, verification_status)
           VALUES ($1, 'rollback-test-prayer', 'Rollback Test', 'mantra', 'Sanskrit', 'draft', 'draft')`,
          [badId]
        );
        await tx.query(
          `INSERT INTO scripture_verses (id, scripture_id, verse_number, original_text, provenance)
           VALUES ($1, $2, 1, 'ॐ', 'invalid_provenance_triggers_check_failure')`,
          [newId(), badId]
        );
      })
    ).rejects.toThrow();

    const check = await db.query(`SELECT id FROM scriptures WHERE slug = 'rollback-test-prayer'`);
    expect(check.rows).toHaveLength(0);
  });

  it('detects and safely repairs dangling scripture slugs while preserving user Personal Nitya snapshots', async () => {
    const db = getDb();
    const saved = await saveNityaEntry(userId, {
      scriptureSlug: 'durga-stuti-bulk',
      contentOrigin: 'archive',
      collectionName: 'navratri',
    });
    expect(saved.saved).toBe(true);

    // Simulate an out-of-band delete leaving a dangling scripture_slug
    await db.query(`DELETE FROM scriptures WHERE slug = 'durga-stuti-bulk'`);

    const beforeDiag = await runOrphanDiagnostics();
    expect(beforeDiag.counts.nityaEntriesWithDeletedScriptureSlug).toBeGreaterThanOrEqual(1);

    const dryRun = await repairOrphans({ dryRun: true, actions: ['detach_deleted_nitya_slugs'] });
    expect(dryRun.dryRun).toBe(true);
    expect(dryRun.affected.detach_deleted_nitya_slugs).toBeGreaterThanOrEqual(1);

    const realRepair = await repairOrphans({ dryRun: false, actions: ['detach_deleted_nitya_slugs'] });
    expect(realRepair.dryRun).toBe(false);
    expect(realRepair.after.counts.nityaEntriesWithDeletedScriptureSlug).toBe(0);

    // Verify user's personal snapshot text was PRESERVED (only dangling link nulled)
    const preserved = await db.query<{ original_text: string; scripture_slug: string | null }>(
      `SELECT original_text, scripture_slug FROM nitya_entries WHERE id = $1`,
      [saved.entry!.id]
    );
    expect(preserved.rows[0]?.scripture_slug).toBeNull();
    expect(preserved.rows[0]?.original_text).toContain('या देवी');
  });
});
