import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const db = getDb();

  const conditions = [`publication_status = 'published'`];
  const params: unknown[] = [];
  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(title ILIKE $${params.length} OR deity ILIKE $${params.length} OR overview ILIKE $${params.length})`);
  }

  const res = await db.query(
    `SELECT id, slug, title, deity, duration_minutes, difficulty, overview, source_info
     FROM puja_guides
     WHERE ${conditions.join(' AND ')}
     ORDER BY title ASC`,
    params
  );
  return NextResponse.json(
    { items: res.rows },
    {
      headers: {
        'Cache-Control': 'private, no-store',
      },
    }
  );
}
