import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { foldIndicTransliteration, normalizeMultilingualQuery } from '@/lib/i18n/search';

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim() || '';
  const limit = Math.min(12, Math.max(1, Number(searchParams.get('limit') || 6)));

  if (q.length < 1) {
    return NextResponse.json({
      query: q,
      scriptures: [],
      verses: [],
      nityaEntries: [],
      festivals: [],
      pujas: [],
    });
  }

  const nq = normalizeMultilingualQuery(q);
  const terms = nq.terms.length > 0 ? nq.terms : [q];
  const foldedLike = `%${nq.folded || foldIndicTransliteration(q)}%`;
  const db = getDb();

  const buildOrClause = (columns: string[], startIdx: number): { sql: string; params: string[] } => {
    const params: string[] = [];
    const groups: string[] = [];
    for (const term of terms) {
      params.push(`%${term}%`);
      const idx = startIdx + params.length;
      groups.push(`(${columns.map((c) => `${c} ILIKE $${idx}`).join(' OR ')})`);
    }
    return { sql: `(${groups.join(' OR ')})`, params };
  };

  const scWhere = buildOrClause(
    ['title', 'subtitle', 'deity', 'summary', 'slug', 'search_aliases::text'],
    0
  );
  const neWhere = buildOrClause(['title', 'content_type', 'collection_name', 'chapter_or_section'], 1);
  const feWhere = buildOrClause(['name', 'deity', 'tithi_name', 'description', 'search_aliases::text'], 0);
  const pjWhere = buildOrClause(['title', 'deity', 'overview', 'search_aliases::text'], 0);
  const ftsQuery = nq.cleaned || q;
  const verseWhere = buildOrClause(['v.original_text', 'v.section_title', 'tr.full_meaning', 'tl.transliterated_text'], 0);
  const foldedParamIdx = verseWhere.params.length + 1;
  const ftsParamIdx = verseWhere.params.length + 2;
  const limitParamIdx = verseWhere.params.length + 3;

  const [scripturesRes, versesRes, nityaRes, festivalsRes, pujasRes] = await Promise.all([
    db.query(
      `SELECT slug, title, category, deity, duration_minutes
       FROM scriptures
       WHERE publication_status = 'published'
         AND (${scWhere.sql} OR to_tsvector('simple', COALESCE(title,'') || ' ' || COALESCE(subtitle,'') || ' ' || COALESCE(deity,'') || ' ' || COALESCE(summary,'')) @@ plainto_tsquery('simple', $${scWhere.params.length + 1}))
       ORDER BY is_featured DESC, title ASC
       LIMIT $${scWhere.params.length + 2}`,
      [...scWhere.params, ftsQuery, limit]
    ),
    db.query(
      `SELECT DISTINCT ON (v.id)
         s.slug AS scripture_slug,
         s.title AS scripture_title,
         v.verse_number,
         v.section_title,
         LEFT(COALESCE(tr.full_meaning, v.original_text), 140) AS snippet
       FROM scripture_verses v
       JOIN scriptures s ON s.id = v.scripture_id
       LEFT JOIN translations tr ON tr.verse_id = v.id
       LEFT JOIN transliterations tl ON tl.verse_id = v.id
       WHERE s.publication_status = 'published'
         AND (
           ${verseWhere.sql}
           OR LOWER(translate(COALESCE(tl.transliterated_text,''), 'āīūṛṝḷśṣṇṭḍṅñṁḥ', 'aiurrlssntdnnmh')) LIKE $${foldedParamIdx}
           OR to_tsvector('simple', COALESCE(v.original_text,'') || ' ' || COALESCE(v.section_title,'')) @@ plainto_tsquery('simple', $${ftsParamIdx})
           OR to_tsvector('simple', COALESCE(tr.full_meaning,'')) @@ plainto_tsquery('simple', $${ftsParamIdx})
         )
       ORDER BY v.id, v.verse_number ASC
       LIMIT $${limitParamIdx}`,
      [...verseWhere.params, foldedLike, ftsQuery, limit]
    ),
    db.query(
      `SELECT id, title, content_type, verification_status, scripture_slug, collection_name
       FROM nitya_entries
       WHERE user_id = $1 AND ${neWhere.sql}
       ORDER BY display_order ASC, created_at DESC
       LIMIT $${neWhere.params.length + 2}`,
      [user.userId, ...neWhere.params, limit]
    ),
    db.query(
      `SELECT slug, name, festival_date, category, tithi_name
       FROM festivals
       WHERE publication_status = 'published' AND ${feWhere.sql}
       ORDER BY festival_date ASC
       LIMIT $${feWhere.params.length + 1}`,
      [...feWhere.params, limit]
    ),
    db.query(
      `SELECT slug, title, deity, duration_minutes, difficulty
       FROM puja_guides
       WHERE publication_status = 'published' AND ${pjWhere.sql}
       ORDER BY title ASC
       LIMIT $${pjWhere.params.length + 1}`,
      [...pjWhere.params, limit]
    ),
  ]);

  return NextResponse.json(
    {
      query: q,
      scriptures: scripturesRes.rows,
      verses: versesRes.rows,
      nityaEntries: nityaRes.rows,
      festivals: festivalsRes.rows,
      pujas: pujasRes.rows,
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
