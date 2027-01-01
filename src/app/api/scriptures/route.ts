import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { normalizeMultilingualQuery } from '@/lib/i18n/search';

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category')?.trim();
  const deity = searchParams.get('deity')?.trim();
  const language = searchParams.get('language')?.trim();
  const q = searchParams.get('q')?.trim();
  const featured = searchParams.get('featured');
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 50)));
  const offset = Math.max(0, Number(searchParams.get('offset') || 0));

  const conditions: string[] = [`s.publication_status = 'published'`];
  const params: unknown[] = [];

  if (category && category !== 'all') {
    params.push(category);
    conditions.push(`s.category = $${params.length}`);
  }
  if (deity && deity !== 'all') {
    params.push(`%${deity}%`);
    conditions.push(`s.deity ILIKE $${params.length}`);
  }
  if (language && language !== 'all') {
    params.push(`%${language}%`);
    conditions.push(`s.original_language ILIKE $${params.length}`);
  }
  if (featured === 'true') {
    conditions.push('s.is_featured = TRUE');
  }
  if (q) {
    const nq = normalizeMultilingualQuery(q);
    if (nq.terms.length > 0) {
      const orParts: string[] = [];
      for (const term of nq.terms) {
        params.push(`%${term}%`);
        const idx = params.length;
        orParts.push(
          `(s.title ILIKE $${idx} OR s.subtitle ILIKE $${idx} OR s.deity ILIKE $${idx} OR s.summary ILIKE $${idx} OR s.slug ILIKE $${idx} OR s.search_aliases::text ILIKE $${idx})`
        );
      }
      conditions.push(`(${orParts.join(' OR ')})`);
    }
  }

  const where = conditions.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM scriptures s WHERE ${where}`,
    params
  );

  params.push(limit, offset);
  const rowsRes = await db.query(
    `SELECT s.id, s.slug, s.title, s.subtitle, s.category, s.deity,
            s.original_language, s.primary_script, s.summary, s.copyright_info,
            s.verification_status, s.is_featured, s.recommended_time,
            s.recommended_weekday, s.duration_minutes, s.tags, s.content_version,
            s.updated_at, c.name AS source_name, c.author_or_lineage,
            (SELECT COUNT(*)::int FROM scripture_verses v WHERE v.scripture_id = s.id) AS verse_count
     FROM scriptures s
     LEFT JOIN content_sources c ON c.id = s.source_id
     WHERE ${where}
     ORDER BY s.is_featured DESC, s.title ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json(
    {
      items: rowsRes.rows,
      total: Number(countRes.rows[0]?.count || 0),
      limit,
      offset,
    },
    {
      headers: {
        'Cache-Control': 'private, no-store',
      },
    }
  );
}
