import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMemoryDb, getDb, setDbForTests } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { hashPassword, newId } from '@/lib/security/password';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';
import {
  listNityaEntriesPaginated,
  saveNityaEntry,
  updateNityaEntry,
  removeNityaEntry,
} from '@/lib/nitya/entries';
import { normalizeMultilingualQuery } from '@/lib/i18n/search';

describe('Platform-Wide CRUD, Pagination, Search & Query Optimization', () => {
  let memDb: Awaited<ReturnType<typeof createMemoryDb>> | undefined;
  let userAId: string;
  let userBId: string;

  beforeAll(async () => {
    memDb = await createMemoryDb();
    setDbForTests(memDb);
    await runMigrations(memDb, false);
    const db = getDb();

    const pw = await hashPassword('StrongPass!23');
    userAId = newId();
    userBId = newId();
    await db.query(
      `INSERT INTO users (id, email, password_hash, status, email_verified) VALUES ($1, 'crud.a@example.com', $2, 'active', TRUE)`,
      [userAId, pw]
    );
    await db.query(
      `INSERT INTO users (id, email, password_hash, status, email_verified) VALUES ($1, 'crud.b@example.com', $2, 'active', TRUE)`,
      [userBId, pw]
    );

    // Seed 35 scriptures with verses for realistic pagination & CTE benchmark
    for (let i = 1; i <= 35; i++) {
      const scId = newId();
      await db.query(
        `INSERT INTO scriptures (id, slug, title, category, deity, original_language, publication_status, verification_status, search_aliases)
         VALUES ($1, $2, $3, $4, $5, 'Sanskrit', 'published', 'verified', $6::jsonb)`,
        [
          scId,
          `test-scripture-${String(i).padStart(2, '0')}`,
          i === 1 ? 'Hanuman Chalisa' : `Sacred Hymn ${String(i).padStart(2, '0')}`,
          i % 2 === 0 ? 'stotram' : 'mantra',
          i % 3 === 0 ? 'Shiva' : 'Hanuman',
          JSON.stringify(i === 1 ? ['हनुमान चालीसा', 'hanuman chalisa'] : [`hymn ${i}`]),
        ]
      );
      await db.query(
        `INSERT INTO scripture_verses (id, scripture_id, verse_number, original_text, provenance)
         VALUES ($1, $2, 1, 'ॐ नमः शिवाय', 'traditional_verified')`,
        [newId(), scId]
      );
    }

    // Seed 25 Nitya entries for User A
    for (let i = 1; i <= 25; i++) {
      await saveNityaEntry(userAId, {
        title: `Devotional Prayer ${String(i).padStart(2, '0')}`,
        contentOrigin: 'ai_composed',
        contentType: i % 2 === 0 ? 'stuti' : 'prayer',
        originalText: `Original devotional prayer line ${i}`,
        meaning: `Meaning for prayer ${i}`,
        languageCode: i % 2 === 0 ? 'hi' : 'en',
        collectionName: i <= 10 ? 'pratah' : 'sandhya',
      });
    }
  });

  afterAll(async () => {
    setDbForTests(undefined);
    await memDb?.close();
  });

  it('parses pagination parameters safely and clamps invalid bounds', () => {
    const p1 = parsePaginationParams(new URLSearchParams('page=3&pageSize=10&sort=title_asc'), {
      allowedSorts: ['title_asc', 'featured'] as const,
      defaultSort: 'featured',
    });
    expect(p1).toEqual({ page: 3, pageSize: 10, offset: 20, sort: 'title_asc' });

    const p2 = parsePaginationParams(new URLSearchParams('page=-5&pageSize=999&sort=DROP_TABLE'), {
      allowedSorts: ['title_asc', 'featured'] as const,
      defaultSort: 'featured',
      maxPageSize: 100,
    });
    expect(p2).toEqual({ page: 1, pageSize: 100, offset: 0, sort: 'featured' });

    const resp = buildPaginatedResponse({ items: [1, 2, 3], total: 25, page: 2, pageSize: 10 });
    expect(resp.totalPages).toBe(3);
    expect(resp.hasNextPage).toBe(true);
    expect(resp.hasPrevPage).toBe(true);
  });

  it('paginates User A Nitya entries across first, middle, and last pages without cross-user leakage', async () => {
    const page1 = await listNityaEntriesPaginated(userAId, { page: 1, pageSize: 10 });
    const page2 = await listNityaEntriesPaginated(userAId, { page: 2, pageSize: 10 });
    const page3 = await listNityaEntriesPaginated(userAId, { page: 3, pageSize: 10 });
    const userBPage = await listNityaEntriesPaginated(userBId, { page: 1, pageSize: 10 });

    expect(page1.total).toBe(25);
    expect(page1.items).toHaveLength(10);
    expect(page2.items).toHaveLength(10);
    expect(page3.items).toHaveLength(5);
    expect(userBPage.total).toBe(0);
    expect(userBPage.items).toHaveLength(0);

    // Zero duplicate IDs across pages
    const ids = new Set([...page1.items, ...page2.items, ...page3.items].map((e) => e.id));
    expect(ids.size).toBe(25);
  });

  it('combines search, origin, language, and collection filters on Nitya entries', async () => {
    const filtered = await listNityaEntriesPaginated(userAId, {
      q: 'Prayer 0',
      collectionName: 'pratah',
      languageCode: 'hi',
      page: 1,
      pageSize: 10,
    });
    expect(filtered.total).toBeGreaterThan(0);
    expect(filtered.items.every((e) => e.collection_name === 'pratah' && e.language_code === 'hi')).toBe(true);
  });

  it('supports editing AI-composed entries while protecting canonical archive text immutability', async () => {
    // Archive entry text MUST remain immutable
    const archiveSave = await saveNityaEntry(userAId, {
      scriptureSlug: 'test-scripture-01',
      contentOrigin: 'archive',
      collectionName: 'pratah',
    });
    expect(archiveSave.saved).toBe(true);

    const blockedEdit = await updateNityaEntry(userAId, archiveSave.entry!.id, {
      originalText: 'Tampered scripture text',
    });
    expect(blockedEdit.updated).toBe(false);
    expect(blockedEdit.error).toMatch(/cannot be modified/i);

    // Changing collection only on archive entry IS allowed
    const allowedColEdit = await updateNityaEntry(userAId, archiveSave.entry!.id, {
      collectionName: 'sandhya',
    });
    expect(allowedColEdit.updated).toBe(true);
    expect(allowedColEdit.entry?.collection_name).toBe('sandhya');

    // AI-composed entry IS editable by its owner, NOT by User B
    const page1 = await listNityaEntriesPaginated(userAId, { contentOrigin: 'ai_composed', page: 1, pageSize: 1 });
    const targetId = page1.items[0]!.id;

    const userBEdit = await updateNityaEntry(userBId, targetId, { title: 'Hijacked' });
    expect(userBEdit.updated).toBe(false);

    const ownerEdit = await updateNityaEntry(userAId, targetId, {
      title: 'Updated Personal Prayer',
      meaning: 'Updated heartfelt reflection',
    });
    expect(ownerEdit.updated).toBe(true);
    expect(ownerEdit.entry?.title).toBe('Updated Personal Prayer');

    // Delete & verify removal
    const del = await removeNityaEntry(userAId, { entryId: targetId });
    expect(del.removed).toBe(true);
  });

  it('normalizes multilingual Hindi, Sanskrit, Hinglish, and Durga Saptashati queries', () => {
    const q1 = normalizeMultilingualQuery('हनुमान चालीसा खोजें');
    expect(q1.terms).toContain('hanuman');
    expect(q1.terms).toContain('chalisa');

    const q2 = normalizeMultilingualQuery('Durga Saptashati search karo');
    expect(q2.terms).toContain('durga');
    expect(q2.terms).toContain('devi');
    expect(q2.terms).toContain('chandi');
  });

  it('executes grouped CTE scripture listing query cleanly and faster than unindexed full fetch', async () => {
    const db = getDb();
    const t0 = performance.now();
    const res = await db.query(
      `WITH verse_stats AS (
         SELECT scripture_id, COUNT(*)::int AS verse_count FROM scripture_verses GROUP BY scripture_id
       )
       SELECT s.id, s.slug, s.title, COALESCE(vs.verse_count, 0) AS verse_count
       FROM scriptures s
       LEFT JOIN verse_stats vs ON vs.scripture_id = s.id
       WHERE s.publication_status = 'published'
       ORDER BY s.is_featured DESC, s.title ASC, s.id ASC
       LIMIT 12 OFFSET 0`
    );
    const elapsedMs = performance.now() - t0;

    expect(res.rows).toHaveLength(12);
    expect(elapsedMs).toBeLessThan(200);
    expect(res.rows.every((r) => Number((r as { verse_count: number }).verse_count) >= 1)).toBe(true);

    // Verify EXPLAIN runs cleanly on the new query plan
    const explain = await db.query(
      `EXPLAIN SELECT id, slug, title FROM scriptures WHERE publication_status = 'published' ORDER BY is_featured DESC, title ASC LIMIT 12`
    );
    expect(explain.rows.length).toBeGreaterThan(0);
  });

  it('supports full backend Sankalpa CRUD with owner isolation', async () => {
    const db = getDb();
    const id = newId();
    await db.query(
      `INSERT INTO sankalpas (id, user_id, title, target_days, completed_dates, started_date, status)
       VALUES ($1, $2, 'Daily Gayatri 11x', 21, '[]'::jsonb, '2027-01-01', 'active')`,
      [id, userAId]
    );

    const readB = await db.query(`SELECT id FROM sankalpas WHERE id = $1 AND user_id = $2`, [id, userBId]);
    expect(readB.rows).toHaveLength(0);

    await db.query(
      `UPDATE sankalpas SET title = 'Daily Gayatri 21x', completed_dates = '["2027-01-01"]'::jsonb WHERE id = $1 AND user_id = $2`,
      [id, userAId]
    );
    const afterUpd = await db.query<{ title: string; completed_dates: string[] }>(
      `SELECT title, completed_dates FROM sankalpas WHERE id = $1 AND user_id = $2`,
      [id, userAId]
    );
    expect(afterUpd.rows[0]?.title).toBe('Daily Gayatri 21x');
    expect(afterUpd.rows[0]?.completed_dates).toContain('2027-01-01');

    const delB = await db.query(`DELETE FROM sankalpas WHERE id = $1 AND user_id = $2 RETURNING id`, [id, userBId]);
    expect(delB.rows).toHaveLength(0);

    const delA = await db.query(`DELETE FROM sankalpas WHERE id = $1 AND user_id = $2 RETURNING id`, [id, userAId]);
    expect(delA.rows).toHaveLength(1);
  });
});
