import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';

const CreatePlaylistSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(400).optional(),
  collectionType: z.enum(['pratah', 'sandhya', 'night', 'weekday', 'festival', 'custom']).default('custom'),
  items: z
    .array(
      z.object({
        scriptureSlug: z.string(),
        titleSnapshot: z.string(),
        repeatCount: z.number().int().min(1).max(108).optional(),
      })
    )
    .optional(),
});

export async function GET() {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const db = getDb();
  const playlists = await db.query<{
    id: string;
    name: string;
    description: string;
    collection_type: string;
    is_favourite: boolean;
    updated_at: string;
  }>(
    `SELECT id, name, description, collection_type, is_favourite, updated_at
     FROM playlists WHERE user_id = $1 ORDER BY updated_at DESC`,
    [user.userId]
  );

  const ids = playlists.rows.map((p) => p.id);
  const itemsByPl = new Map<string, unknown[]>();
  if (ids.length > 0) {
    const itemsRes = await db.query<{
      id: string;
      playlist_id: string;
      scripture_slug: string;
      title_snapshot: string;
      position: number;
      repeat_count: number;
    }>(
      `SELECT id, playlist_id, scripture_slug, title_snapshot, position, repeat_count
       FROM playlist_items WHERE playlist_id = ANY($1::uuid[]) ORDER BY position ASC`,
      [ids]
    );
    for (const it of itemsRes.rows) {
      const arr = itemsByPl.get(it.playlist_id) ?? [];
      arr.push(it);
      itemsByPl.set(it.playlist_id, arr);
    }
  }

  return NextResponse.json({
    guest: false,
    items: playlists.rows.map((p) => ({ ...p, items: itemsByPl.get(p.id) ?? [] })),
  });
}

export async function POST(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = CreatePlaylistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid playlist payload', details: parsed.error.flatten() }, { status: 400 });
  }

  const db = getDb();
  const id = newId();
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO playlists (id, user_id, name, description, collection_type) VALUES ($1,$2,$3,$4,$5)`,
      [id, user.userId, parsed.data.name, parsed.data.description ?? '', parsed.data.collectionType]
    );
    if (parsed.data.items) {
      for (let i = 0; i < parsed.data.items.length; i++) {
        const it = parsed.data.items[i]!;
        const sc = await tx.query<{ id: string }>('SELECT id FROM scriptures WHERE slug = $1 LIMIT 1', [it.scriptureSlug]);
        await tx.query(
          `INSERT INTO playlist_items (id, playlist_id, scripture_id, scripture_slug, title_snapshot, position, repeat_count)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [newId(), id, sc.rows[0]?.id ?? null, it.scriptureSlug, it.titleSnapshot, i, it.repeatCount ?? 1]
        );
      }
    }
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Playlist id required' }, { status: 400 });
  const db = getDb();
  await db.query('DELETE FROM playlists WHERE id = $1 AND user_id = $2', [id, user.userId]);
  return NextResponse.json({ ok: true });
}
