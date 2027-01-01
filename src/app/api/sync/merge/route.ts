import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';
import { checkRateLimitAsync, getClientIp } from '@/lib/security/rate-limit';

const SyncSchema = z.object({
  playlists: z
    .array(
      z.object({
        id: z.string().max(120),
        name: z.string().min(1).max(120),
        collectionType: z.string().max(40).default('custom'),
        items: z
          .array(
            z.object({
              scriptureSlug: z.string().max(120),
              titleSnapshot: z.string().max(200),
              position: z.number().int().min(0).max(1000),
              repeatCount: z.number().int().min(1).max(108).optional(),
            })
          )
          .max(100)
          .default([]),
      })
    )
    .max(200)
    .default([]),
  routines: z
    .array(
      z.object({
        id: z.string().max(120),
        name: z.string().min(1).max(120),
        scheduleType: z.string().max(40).default('daily'),
        scheduledTime: z.string().max(20).optional(),
        steps: z
          .array(
            z.object({
              title: z.string().max(200),
              stepType: z.string().max(40).default('scripture'),
              scriptureSlug: z.string().max(120).optional(),
              durationMinutes: z.number().int().min(1).max(240).optional(),
              position: z.number().int().min(0).max(1000),
            })
          )
          .max(100)
          .default([]),
      })
    )
    .max(200)
    .default([]),
  bookmarks: z
    .array(
      z.object({
        scriptureSlug: z.string().max(120),
        verseNumber: z.number().int().min(0).max(10000).nullable().optional(),
        note: z.string().max(500).optional(),
      })
    )
    .max(500)
    .default([]),
  japamalaSessions: z
    .array(
      z.object({
        clientSessionId: z.string().max(120),
        mantraName: z.string().max(120),
        beadCount: z.number().int().min(0).max(100000),
        completedMalas: z.number().int().min(0).max(10000),
        durationSeconds: z.number().int().min(0).max(864000),
        sessionDate: z.string().max(40),
      })
    )
    .max(500)
    .default([]),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`sync:merge:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Sync rate limit exceeded' }, { status: 429 });
  }
  const user = await getUserSession();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required for cloud sync' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = SyncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid sync payload', details: parsed.error.flatten() }, { status: 400 });
  }

  const db = getDb();
  const merged = { playlists: 0, routines: 0, bookmarks: 0, japamalaSessions: 0 };

  await db.transaction(async (tx) => {
    // 1. Merge playlists safely by (user_id, client_id) or (user_id, LOWER(name))
    for (const pl of parsed.data.playlists) {
      const existing = await tx.query<{ id: string }>(
        'SELECT id FROM playlists WHERE user_id = $1 AND (client_id = $2 OR LOWER(name) = LOWER($3)) LIMIT 1',
        [user.userId, pl.id, pl.name]
      );
      let playlistId = existing.rows[0]?.id;
      if (!playlistId) {
        playlistId = newId();
        const validType = ['pratah', 'sandhya', 'night', 'weekday', 'festival', 'custom'].includes(pl.collectionType)
          ? pl.collectionType
          : 'custom';
        await tx.query(
          `INSERT INTO playlists (id, user_id, client_id, name, collection_type) VALUES ($1,$2,$3,$4,$5)`,
          [playlistId, user.userId, pl.id, pl.name, validType]
        );
        merged.playlists += 1;
      }

      for (const item of pl.items) {
        const dup = await tx.query<{ id: string }>(
          'SELECT id FROM playlist_items WHERE playlist_id = $1 AND scripture_slug = $2 LIMIT 1',
          [playlistId, item.scriptureSlug]
        );
        if (!dup.rows[0]) {
          const sc = await tx.query<{ id: string }>('SELECT id FROM scriptures WHERE slug = $1 LIMIT 1', [item.scriptureSlug]);
          await tx.query(
            `INSERT INTO playlist_items (id, playlist_id, scripture_id, scripture_slug, title_snapshot, position, repeat_count)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [newId(), playlistId, sc.rows[0]?.id ?? null, item.scriptureSlug, item.titleSnapshot, item.position, item.repeatCount ?? 1]
          );
        }
      }
    }

    // 2. Merge routines safely by (user_id, client_id) or name
    for (const rt of parsed.data.routines) {
      const existing = await tx.query<{ id: string }>(
        'SELECT id FROM routines WHERE user_id = $1 AND (client_id = $2 OR LOWER(name) = LOWER($3)) LIMIT 1',
        [user.userId, rt.id, rt.name]
      );
      if (!existing.rows[0]) {
        const routineId = newId();
        const validSchedule = ['daily', 'weekday', 'weekly', 'festival', 'custom'].includes(rt.scheduleType)
          ? rt.scheduleType
          : 'daily';
        await tx.query(
          `INSERT INTO routines (id, user_id, client_id, name, schedule_type, scheduled_time)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [routineId, user.userId, rt.id, rt.name, validSchedule, rt.scheduledTime ?? null]
        );
        for (const st of rt.steps) {
          const sc = st.scriptureSlug
            ? await tx.query<{ id: string }>('SELECT id FROM scriptures WHERE slug = $1 LIMIT 1', [st.scriptureSlug])
            : { rows: [] as Array<{ id: string }> };
          const validStepType = ['scripture', 'japamala', 'meditation', 'aarti', 'custom'].includes(st.stepType)
            ? st.stepType
            : 'scripture';
          await tx.query(
            `INSERT INTO routine_steps (id, routine_id, position, step_type, title, scripture_id, scripture_slug, duration_minutes)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
            [newId(), routineId, st.position, validStepType, st.title, sc.rows[0]?.id ?? null, st.scriptureSlug ?? null, st.durationMinutes ?? 5]
          );
        }
        merged.routines += 1;
      }
    }

    // 3. Merge bookmarks (deduplicated)
    for (const bm of parsed.data.bookmarks) {
      const sc = await tx.query<{ id: string }>('SELECT id FROM scriptures WHERE slug = $1 LIMIT 1', [bm.scriptureSlug]);
      const res = await tx.query(
        `INSERT INTO bookmarks (id, user_id, scripture_id, scripture_slug, verse_number, note)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (user_id, scripture_slug, verse_number) DO NOTHING`,
        [newId(), user.userId, sc.rows[0]?.id ?? null, bm.scriptureSlug, bm.verseNumber ?? 0, bm.note ?? null]
      );
      if (res.rowCount > 0) merged.bookmarks += 1;
    }

    // 4. Merge Japamala sessions (preserve highest bead_count/completed_malas on duplicate clientSessionId)
    for (const js of parsed.data.japamalaSessions) {
      const existing = await tx.query<{ id: string; bead_count: number; completed_malas: number }>(
        'SELECT id, bead_count, completed_malas FROM japamala_sessions WHERE user_id = $1 AND client_session_id = $2 LIMIT 1',
        [user.userId, js.clientSessionId]
      );
      if (!existing.rows[0]) {
        await tx.query(
          `INSERT INTO japamala_sessions (id, user_id, client_session_id, mantra_name, bead_count, completed_malas, duration_seconds, session_date)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [newId(), user.userId, js.clientSessionId, js.mantraName, js.beadCount, js.completedMalas, js.durationSeconds, js.sessionDate]
        );
        merged.japamalaSessions += 1;
      } else if (js.beadCount > existing.rows[0].bead_count || js.completedMalas > existing.rows[0].completed_malas) {
        await tx.query(
          `UPDATE japamala_sessions SET bead_count = GREATEST(bead_count, $1), completed_malas = GREATEST(completed_malas, $2), updated_at = NOW() WHERE id = $3`,
          [js.beadCount, js.completedMalas, existing.rows[0].id]
        );
        merged.japamalaSessions += 1;
      }
    }
  });

  await writeAuditLog({
    actorType: 'user',
    actorId: user.userId,
    actorEmail: user.email,
    action: 'user.sync_merge',
    targetEntity: 'user_data',
    targetId: user.userId,
    result: 'success',
    metadata: merged,
  });

  return NextResponse.json({ ok: true, merged });
}
