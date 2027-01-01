import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';

const HistorySchema = z.object({
  scriptureSlug: z.string().min(1),
  lastVerseNumber: z.number().int().min(1).default(1),
});

export async function GET() {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const db = getDb();
  const res = await db.query(
    `SELECT h.scripture_slug, h.last_verse_number, h.read_count, h.last_read_at, s.title
     FROM reading_history h
     LEFT JOIN scriptures s ON s.slug = h.scripture_slug
     WHERE h.user_id = $1 ORDER BY h.last_read_at DESC LIMIT 30`,
    [user.userId]
  );
  return NextResponse.json({ guest: false, items: res.rows });
}

export async function POST(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = HistorySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid history payload' }, { status: 400 });
  const db = getDb();
  const sc = await db.query<{ id: string }>('SELECT id FROM scriptures WHERE slug = $1 LIMIT 1', [parsed.data.scriptureSlug]);
  await db.query(
    `INSERT INTO reading_history (id, user_id, scripture_id, scripture_slug, last_verse_number, read_count, last_read_at)
     VALUES ($1,$2,$3,$4,$5,1,NOW())
     ON CONFLICT (user_id, scripture_slug)
     DO UPDATE SET last_verse_number = EXCLUDED.last_verse_number, read_count = reading_history.read_count + 1, last_read_at = NOW()`,
    [newId(), user.userId, sc.rows[0]?.id ?? null, parsed.data.scriptureSlug, parsed.data.lastVerseNumber]
  );
  return NextResponse.json({ ok: true });
}
