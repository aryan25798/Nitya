import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { normalizeMultilingualQuery } from '@/lib/i18n/search';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const ALLOWED_SORTS = ['title_asc', 'duration_asc', 'duration_desc'] as const;

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const difficulty = searchParams.get('difficulty')?.trim();

  const { page, pageSize, offset, sort } = parsePaginationParams(searchParams, {
    defaultPageSize: 10,
    maxPageSize: 100,
    allowedSorts: ALLOWED_SORTS,
    defaultSort: 'title_asc',
  });

  const conditions = [`publication_status = 'published'`];
  const params: unknown[] = [];

  if (difficulty && difficulty !== 'all') {
    params.push(difficulty);
    conditions.push(`difficulty = $${params.length}`);
  }
  if (q) {
    const nq = normalizeMultilingualQuery(q);
    if (nq.terms.length > 0) {
      const orParts: string[] = [];
      for (const term of nq.terms) {
        params.push(`%${term}%`);
        const idx = params.length;
        orParts.push(
          `(title ILIKE $${idx} OR deity ILIKE $${idx} OR overview ILIKE $${idx} OR search_aliases::text ILIKE $${idx})`
        );
      }
      conditions.push(`(${orParts.join(' OR ')})`);
    }
  }

  const orderBy =
    sort === 'duration_asc'
      ? 'duration_minutes ASC, title ASC, id ASC'
      : sort === 'duration_desc'
        ? 'duration_minutes DESC, title ASC, id ASC'
        : 'title ASC, id ASC';

  const where = conditions.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM puja_guides WHERE ${where}`,
    params
  );

  params.push(pageSize, offset);
  const res = await db.query(
    `SELECT id, slug, title, deity, duration_minutes, difficulty, overview, source_info
     FROM puja_guides
     WHERE ${where}
     ORDER BY ${orderBy}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json(
    buildPaginatedResponse({
      items: res.rows,
      total: Number(countRes.rows[0]?.count || 0),
      page,
      pageSize,
    }),
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
