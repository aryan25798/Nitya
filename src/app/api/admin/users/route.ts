import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const ALLOWED_SORTS = ['created_desc', 'name_asc', 'email_asc', 'malas_desc'] as const;

export async function GET(req: Request) {
  const auth = await requireAdmin('users.read');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const status = searchParams.get('status');
  const { page, pageSize, offset, sort } = parsePaginationParams(searchParams, {
    defaultPageSize: 20,
    maxPageSize: 100,
    allowedSorts: ALLOWED_SORTS,
    defaultSort: 'created_desc',
  });

  const conds = ['1 = 1'];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conds.push(`(u.email ILIKE $${params.length} OR p.display_name ILIKE $${params.length})`);
  }
  if (status && status !== 'all') {
    params.push(status);
    conds.push(`u.status = $${params.length}`);
  }

  const orderBy =
    sort === 'name_asc'
      ? 'COALESCE(p.display_name, u.email) ASC, u.id ASC'
      : sort === 'email_asc'
        ? 'u.email ASC, u.id ASC'
        : sort === 'malas_desc'
          ? 'COALESCE(jm.total_malas, 0) DESC, u.created_at DESC, u.id ASC'
          : 'u.created_at DESC, u.id ASC';

  const where = conds.join(' AND ');
  const db = getDb();
  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id WHERE ${where}`,
    params
  );

  // Grouped CTEs replace 3 correlated subqueries per user row; NEVER select password_hash
  params.push(pageSize, offset);
  const rowsRes = await db.query(
    `WITH pl_stats AS (
       SELECT user_id, COUNT(*)::int AS playlist_count FROM playlists GROUP BY user_id
     ),
     rt_stats AS (
       SELECT user_id, COUNT(*)::int AS routine_count FROM routines GROUP BY user_id
     ),
     jm_stats AS (
       SELECT user_id, COALESCE(SUM(completed_malas), 0)::int AS total_malas FROM japamala_sessions GROUP BY user_id
     )
     SELECT u.id, u.email, u.status, u.email_verified, u.last_login_at, u.created_at,
            p.display_name, p.city, p.preferred_language,
            COALESCE(pl.playlist_count, 0) AS playlist_count,
            COALESCE(rt.routine_count, 0) AS routine_count,
            COALESCE(jm.total_malas, 0) AS total_malas
     FROM users u
     LEFT JOIN user_profiles p ON p.user_id = u.id
     LEFT JOIN pl_stats pl ON pl.user_id = u.id
     LEFT JOIN rt_stats rt ON rt.user_id = u.id
     LEFT JOIN jm_stats jm ON jm.user_id = u.id
     WHERE ${where}
     ORDER BY ${orderBy}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json(
    buildPaginatedResponse({
      items: rowsRes.rows,
      total: Number(countRes.rows[0]?.count || 0),
      page,
      pageSize,
    })
  );
}
