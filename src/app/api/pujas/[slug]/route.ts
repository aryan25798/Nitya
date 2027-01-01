import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { slug } = await context.params;
  const db = getDb();
  const pRes = await db.query<{ id: string }>(
    `SELECT id, slug, title, deity, duration_minutes, difficulty, overview,
            preparation, samagri, regional_variations, completion_checklist, source_info
     FROM puja_guides WHERE slug = $1 AND publication_status = 'published' LIMIT 1`,
    [slug]
  );
  const puja = pRes.rows[0];
  if (!puja) {
    return NextResponse.json({ error: 'Puja guide not found' }, { status: 404 });
  }
  const stepsRes = await db.query(
    `SELECT step_number, title, instruction, mantra_text, mantra_transliteration, mantra_meaning, duration_minutes
     FROM puja_steps WHERE puja_id = $1 ORDER BY step_number ASC`,
    [puja.id]
  );
  return NextResponse.json({ puja: { ...puja, steps: stepsRes.rows } });
}
