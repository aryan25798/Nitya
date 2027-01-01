import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const StepSchema = z.object({
  title: z.string().min(1).max(120),
  stepType: z.enum(['scripture', 'japamala', 'meditation', 'aarti', 'custom']).default('scripture'),
  scriptureSlug: z.string().optional(),
  durationMinutes: z.number().int().min(1).max(120).default(5),
});

const CreateRoutineSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(400).optional(),
  scheduleType: z.enum(['daily', 'weekday', 'weekly', 'festival', 'custom']).default('daily'),
  scheduledTime: z.string().max(20).optional(),
  estimatedMinutes: z.number().int().min(1).max(240).default(15),
  steps: z.array(StepSchema).default([]),
});

const UpdateRoutineSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(400).optional(),
  scheduleType: z.enum(['daily', 'weekday', 'weekly', 'festival', 'custom']).optional(),
  scheduledTime: z.string().max(20).nullable().optional(),
  estimatedMinutes: z.number().int().min(1).max(240).optional(),
  isActive: z.boolean().optional(),
  steps: z.array(StepSchema).optional(),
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
    `SELECT COUNT(*)::text AS count FROM routines WHERE ${where}`,
    params
  );

  params.push(pageSize, offset);
  const routines = await db.query<{
    id: string;
    name: string;
    description: string;
    schedule_type: string;
    scheduled_time: string | null;
    estimated_minutes: number;
    is_active: boolean;
  }>(
    `SELECT id, name, description, schedule_type, scheduled_time, estimated_minutes, is_active
     FROM routines WHERE ${where} ORDER BY created_at DESC, id ASC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  const ids = routines.rows.map((r) => r.id);
  const stepsByRt = new Map<string, unknown[]>();
  if (ids.length > 0) {
    const stepsRes = await db.query<{
      id: string;
      routine_id: string;
      position: number;
      step_type: string;
      title: string;
      scripture_slug: string | null;
      duration_minutes: number;
    }>(
      `SELECT id, routine_id, position, step_type, title, scripture_slug, duration_minutes
       FROM routine_steps WHERE routine_id = ANY($1::uuid[]) ORDER BY position ASC`,
      [ids]
    );
    for (const st of stepsRes.rows) {
      const arr = stepsByRt.get(st.routine_id) ?? [];
      arr.push(st);
      stepsByRt.set(st.routine_id, arr);
    }
  }

  return NextResponse.json({
    guest: false,
    ...buildPaginatedResponse({
      items: routines.rows.map((r) => ({ ...r, steps: stepsByRt.get(r.id) ?? [] })),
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
  const parsed = CreateRoutineSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid routine payload', details: parsed.error.flatten() }, { status: 400 });
  }

  const db = getDb();
  const id = newId();
  const slugs = Array.from(
    new Set(parsed.data.steps.map((s) => s.scriptureSlug).filter((s): s is string => Boolean(s)))
  );

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO routines (id, user_id, name, description, schedule_type, scheduled_time, estimated_minutes)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        id,
        user.userId,
        parsed.data.name,
        parsed.data.description ?? '',
        parsed.data.scheduleType,
        parsed.data.scheduledTime ?? null,
        parsed.data.estimatedMinutes,
      ]
    );

    // Batch lookup eliminates N+1 SELECT per step
    const slugMap = new Map<string, string>();
    if (slugs.length > 0) {
      const scRes = await tx.query<{ id: string; slug: string }>(
        'SELECT id, slug FROM scriptures WHERE slug = ANY($1::text[])',
        [slugs]
      );
      for (const r of scRes.rows) slugMap.set(r.slug, r.id);
    }

    for (let i = 0; i < parsed.data.steps.length; i++) {
      const st = parsed.data.steps[i]!;
      await tx.query(
        `INSERT INTO routine_steps (id, routine_id, position, step_type, title, scripture_id, scripture_slug, duration_minutes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          newId(),
          id,
          i,
          st.stepType,
          st.title,
          st.scriptureSlug ? slugMap.get(st.scriptureSlug) ?? null : null,
          st.scriptureSlug ?? null,
          st.durationMinutes,
        ]
      );
    }
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = UpdateRoutineSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid routine update payload' }, { status: 400 });
  }

  const d = parsed.data;
  const db = getDb();
  const existing = await db.query<{ id: string }>(
    'SELECT id FROM routines WHERE id = $1 AND user_id = $2 LIMIT 1',
    [d.id, user.userId]
  );
  if (!existing.rows[0]) {
    return NextResponse.json({ error: 'Routine not found' }, { status: 404 });
  }

  await db.transaction(async (tx) => {
    await tx.query(
      `UPDATE routines
       SET name = COALESCE($1, name),
           description = COALESCE($2, description),
           schedule_type = COALESCE($3, schedule_type),
           scheduled_time = CASE WHEN $4::boolean THEN $5 ELSE scheduled_time END,
           estimated_minutes = COALESCE($6, estimated_minutes),
           is_active = COALESCE($7, is_active),
           updated_at = NOW()
       WHERE id = $8 AND user_id = $9`,
      [
        d.name ?? null,
        d.description ?? null,
        d.scheduleType ?? null,
        d.scheduledTime !== undefined,
        d.scheduledTime ?? null,
        d.estimatedMinutes ?? null,
        d.isActive ?? null,
        d.id,
        user.userId,
      ]
    );

    if (d.steps) {
      await tx.query('DELETE FROM routine_steps WHERE routine_id = $1', [d.id]);
      const slugs = Array.from(
        new Set(d.steps.map((s) => s.scriptureSlug).filter((s): s is string => Boolean(s)))
      );
      const slugMap = new Map<string, string>();
      if (slugs.length > 0) {
        const scRes = await tx.query<{ id: string; slug: string }>(
          'SELECT id, slug FROM scriptures WHERE slug = ANY($1::text[])',
          [slugs]
        );
        for (const r of scRes.rows) slugMap.set(r.slug, r.id);
      }
      for (let i = 0; i < d.steps.length; i++) {
        const st = d.steps[i]!;
        await tx.query(
          `INSERT INTO routine_steps (id, routine_id, position, step_type, title, scripture_id, scripture_slug, duration_minutes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            newId(),
            d.id,
            i,
            st.stepType,
            st.title,
            st.scriptureSlug ? slugMap.get(st.scriptureSlug) ?? null : null,
            st.scriptureSlug ?? null,
            st.durationMinutes,
          ]
        );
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
  if (!id) return NextResponse.json({ error: 'Routine id required' }, { status: 400 });
  const db = getDb();
  const res = await db.query<{ id: string }>(
    'DELETE FROM routines WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, user.userId]
  );
  if (!res.rows[0]) return NextResponse.json({ error: 'Routine not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
