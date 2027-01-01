import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { normalizeMultilingualQuery } from '@/lib/i18n/search';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const ALLOWED_SORTS = ['date_asc', 'date_desc', 'name_asc'] as const;

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category')?.trim();
  const from = searchParams.get('from')?.trim();
  const q = searchParams.get('q')?.trim();

  const { page, pageSize, offset, sort } = parsePaginationParams(searchParams, {
    defaultPageSize: 10,
    maxPageSize: 100,
    allowedSorts: ALLOWED_SORTS,
    defaultSort: 'date_asc',
  });

  const conditions = [`publication_status = 'published'`];
  const params: unknown[] = [];

  if (category && category !== 'all') {
    params.push(category);
    conditions.push(`category = $${params.length}`);
  }
  if (from) {
    params.push(from);
    conditions.push(`festival_date >= $${params.length}`);
  }
  if (q) {
    const nq = normalizeMultilingualQuery(q);
    if (nq.terms.length > 0) {
      const orParts: string[] = [];
      for (const term of nq.terms) {
        params.push(`%${term}%`);
        const idx = params.length;
        orParts.push(
          `(name ILIKE $${idx} OR deity ILIKE $${idx} OR tithi_name ILIKE $${idx} OR description ILIKE $${idx} OR search_aliases::text ILIKE $${idx})`
        );
      }
      conditions.push(`(${orParts.join(' OR ')})`);
    }
  }

  const orderBy =
    sort === 'date_desc'
      ? 'festival_date DESC, name ASC, id ASC'
      : sort === 'name_asc'
        ? 'name ASC, festival_date ASC, id ASC'
        : 'festival_date ASC, name ASC, id ASC';

  const where = conditions.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM festivals WHERE ${where}`,
    params
  );

  params.push(pageSize, offset);
  const res = await db.query(
    `SELECT id, slug, name, festival_date, category, deity, tithi_name,
            description, observance_notes, regional_variations,
            recommended_scripture_slugs, source_info
     FROM festivals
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
