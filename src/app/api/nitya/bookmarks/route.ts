import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';
import { isValidUuid } from '@/lib/security/sanitize';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const BookmarkSchema = z.object({
  scriptureSlug: z.string().min(1),
  verseNumber: z.number().int().min(0).default(0),
  note: z.string().max(500).optional(),
});

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const scriptureSlug = searchParams.get('scriptureSlug')?.trim() || '';
  const { page, pageSize, offset } = parsePaginationParams(searchParams, {
    defaultPageSize: 50,
    maxPageSize: 200,
  });

  const db = getDb();
  const params: unknown[] = [user.userId];
  let where = 'WHERE b.user_id = $1';
  if (scriptureSlug) {
    params.push(scriptureSlug);
    where += ` AND b.scripture_slug = $${params.length}`;
  }

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM bookmarks b ${where}`,
    params
  );
  const res = await db.query(
    `SELECT b.id, b.scripture_slug, b.verse_number, b.note, b.created_at, s.title
     FROM bookmarks b
     LEFT JOIN scriptures s ON s.slug = b.scripture_slug
     ${where}
     ORDER BY b.created_at DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pageSize, offset]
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

export async function POST(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = BookmarkSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid bookmark' }, { status: 400 });
  const db = getDb();
  const sc = await db.query<{ id: string }>('SELECT id FROM scriptures WHERE slug = $1 LIMIT 1', [parsed.data.scriptureSlug]);
  const res = await db.query<{ id: string }>(
    `INSERT INTO bookmarks (id, user_id, scripture_id, scripture_slug, verse_number, note)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (user_id, scripture_slug, verse_number) DO UPDATE SET note = EXCLUDED.note
     RETURNING id`,
    [newId(), user.userId, sc.rows[0]?.id ?? null, parsed.data.scriptureSlug, parsed.data.verseNumber, parsed.data.note ?? null]
  );
  return NextResponse.json({ ok: true, id: res.rows[0]?.id ?? null }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id || !isValidUuid(id)) {
    return NextResponse.json({ error: 'Valid bookmark UUID required' }, { status: 400 });
  }
  const db = getDb();
  await db.query('DELETE FROM bookmarks WHERE id = $1 AND user_id = $2', [id, user.userId]);
  return NextResponse.json({ ok: true });
}
