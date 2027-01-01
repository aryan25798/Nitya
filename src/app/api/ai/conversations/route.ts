import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const { page, pageSize, offset } = parsePaginationParams(searchParams, {
    defaultPageSize: 30,
    maxPageSize: 100,
  });

  const conds = [`user_id = $1`];
  const params: unknown[] = [user.userId];
  if (q) {
    params.push(`%${q}%`);
    conds.push(`title ILIKE $${params.length}`);
  }
  const where = conds.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM ai_conversations WHERE ${where}`,
    params
  );

  params.push(pageSize, offset);
  const res = await db.query(
    `SELECT id, title, provider, model, status, message_count, total_tokens, last_activity_at, created_at
     FROM ai_conversations WHERE ${where} ORDER BY last_activity_at DESC, id ASC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json({
    guest: false,
    ...buildPaginatedResponse({
      items: res.rows,
      total: Number(countRes.rows[0]?.count || 0),
      page,
      pageSize,
    }),
  });
}
