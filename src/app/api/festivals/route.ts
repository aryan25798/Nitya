import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category');
  const from = searchParams.get('from');
  const db = getDb();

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

  const res = await db.query(
    `SELECT id, slug, name, festival_date, category, deity, tithi_name,
            description, observance_notes, regional_variations,
            recommended_scripture_slugs, source_info
     FROM festivals
     WHERE ${conditions.join(' AND ')}
     ORDER BY festival_date ASC`,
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
