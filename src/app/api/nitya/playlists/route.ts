import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const ItemSchema = z.object({
  scriptureSlug: z.string(),
  titleSnapshot: z.string(),
  repeatCount: z.number().int().min(1).max(108).optional(),
});

const CreatePlaylistSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(400).optional(),
  collectionType: z.enum(['pratah', 'sandhya', 'night', 'weekday', 'festival', 'custom']).default('custom'),
  items: z.array(ItemSchema).optional(),
});

const UpdatePlaylistSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(400).optional(),
  collectionType: z.enum(['pratah', 'sandhya', 'night', 'weekday', 'festival', 'custom']).optional(),
  isFavourite: z.boolean().optional(),
  items: z.array(ItemSchema).optional(),
});

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const { page, pageSize, offset } = parsePaginationParams(searchParams, {
    defaultPageSize: 20,
    maxPageSize: 100,
  });

  const conds = [`user_id = $1`];
  const params: unknown[] = [user.userId];
  if (q) {
    params.push(`%${q}%`);
    conds.push(`(name ILIKE $${params.length} OR description ILIKE $${params.length})`);
  }
  const where = conds.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM playlists WHERE ${where}`,
    params
  );

  params.push(pageSize, offset);
  const playlists = await db.query<{
    id: string;
    name: string;
    description: string;
    collection_type: string;
    is_favourite: boolean;
    updated_at: string;
  }>(
    `SELECT id, name, description, collection_type, is_favourite, updated_at
     FROM playlists WHERE ${where} ORDER BY updated_at DESC, id ASC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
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
    ...buildPaginatedResponse({
      items: playlists.rows.map((p) => ({ ...p, items: itemsByPl.get(p.id) ?? [] })),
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
    if (parsed.data.items && parsed.data.items.length > 0) {
      // Batch lookup eliminates N+1 SELECT per item
      const slugs = Array.from(new Set(parsed.data.items.map((i) => i.scriptureSlug)));
      const scRes = await tx.query<{ id: string; slug: string }>(
        'SELECT id, slug FROM scriptures WHERE slug = ANY($1::text[])',
        [slugs]
      );
      const slugMap = new Map(scRes.rows.map((r) => [r.slug, r.id]));

      for (let i = 0; i < parsed.data.items.length; i++) {
        const it = parsed.data.items[i]!;
        await tx.query(
          `INSERT INTO playlist_items (id, playlist_id, scripture_id, scripture_slug, title_snapshot, position, repeat_count)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [newId(), id, slugMap.get(it.scriptureSlug) ?? null, it.scriptureSlug, it.titleSnapshot, i, it.repeatCount ?? 1]
        );
      }
    }
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = UpdatePlaylistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid playlist update payload' }, { status: 400 });
  }

  const d = parsed.data;
  const db = getDb();
  const exists = await db.query<{ id: string }>(
    'SELECT id FROM playlists WHERE id = $1 AND user_id = $2 LIMIT 1',
    [d.id, user.userId]
  );
  if (!exists.rows[0]) return NextResponse.json({ error: 'Playlist not found' }, { status: 404 });

  await db.transaction(async (tx) => {
    await tx.query(
      `UPDATE playlists
       SET name = COALESCE($1, name),
           description = COALESCE($2, description),
           collection_type = COALESCE($3, collection_type),
           is_favourite = COALESCE($4, is_favourite),
           updated_at = NOW()
       WHERE id = $5 AND user_id = $6`,
      [d.name ?? null, d.description ?? null, d.collectionType ?? null, d.isFavourite ?? null, d.id, user.userId]
    );
    if (d.items) {
      await tx.query('DELETE FROM playlist_items WHERE playlist_id = $1', [d.id]);
      if (d.items.length > 0) {
        const slugs = Array.from(new Set(d.items.map((i) => i.scriptureSlug)));
        const scRes = await tx.query<{ id: string; slug: string }>(
          'SELECT id, slug FROM scriptures WHERE slug = ANY($1::text[])',
          [slugs]
        );
        const slugMap = new Map(scRes.rows.map((r) => [r.slug, r.id]));
        for (let i = 0; i < d.items.length; i++) {
          const it = d.items[i]!;
          await tx.query(
            `INSERT INTO playlist_items (id, playlist_id, scripture_id, scripture_slug, title_snapshot, position, repeat_count)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [newId(), d.id, slugMap.get(it.scriptureSlug) ?? null, it.scriptureSlug, it.titleSnapshot, i, it.repeatCount ?? 1]
          );
        }
      }
    }
  });

  return NextResponse.json({ ok: true, id: d.id });
}

export async function DELETE(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Playlist id required' }, { status: 400 });
  const db = getDb();
  const res = await db.query<{ id: string }>(
    'DELETE FROM playlists WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, user.userId]
  );
  if (!res.rows[0]) return NextResponse.json({ error: 'Playlist not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
