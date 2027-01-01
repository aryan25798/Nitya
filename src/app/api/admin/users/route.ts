import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';

export async function GET(req: Request) {
  const auth = await requireAdmin('users.read');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const status = searchParams.get('status');
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get('pageSize') || 20)));
  const offset = (page - 1) * pageSize;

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

  const where = conds.join(' AND ');
  const db = getDb();
  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id WHERE ${where}`,
    params
  );

  params.push(pageSize, offset);
  // NEVER select password_hash
  const rowsRes = await db.query(
    `SELECT u.id, u.email, u.status, u.email_verified, u.last_login_at, u.created_at,
            p.display_name, p.city, p.preferred_language,
            (SELECT COUNT(*)::int FROM playlists pl WHERE pl.user_id = u.id) AS playlist_count,
            (SELECT COUNT(*)::int FROM routines rt WHERE rt.user_id = u.id) AS routine_count,
            (SELECT COALESCE(SUM(completed_malas), 0)::int FROM japamala_sessions js WHERE js.user_id = u.id) AS total_malas
     FROM users u
     LEFT JOIN user_profiles p ON p.user_id = u.id
     WHERE ${where}
     ORDER BY u.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json({
    items: rowsRes.rows,
    total: Number(countRes.rows[0]?.count || 0),
    page,
    pageSize,
  });
}
