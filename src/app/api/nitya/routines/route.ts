import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';

const CreateRoutineSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(400).optional(),
  scheduleType: z.enum(['daily', 'weekday', 'weekly', 'festival', 'custom']).default('daily'),
  scheduledTime: z.string().max(20).optional(),
  estimatedMinutes: z.number().int().min(1).max(240).default(15),
  steps: z
    .array(
      z.object({
        title: z.string().min(1).max(120),
        stepType: z.enum(['scripture', 'japamala', 'meditation', 'aarti', 'custom']).default('scripture'),
        scriptureSlug: z.string().optional(),
        durationMinutes: z.number().int().min(1).max(120).default(5),
      })
    )
    .default([]),
});

export async function GET() {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const db = getDb();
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
     FROM routines WHERE user_id = $1 ORDER BY created_at DESC`,
    [user.userId]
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
    items: routines.rows.map((r) => ({ ...r, steps: stepsByRt.get(r.id) ?? [] })),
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
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO routines (id, user_id, name, description, schedule_type, scheduled_time, estimated_minutes)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, user.userId, parsed.data.name, parsed.data.description ?? '', parsed.data.scheduleType, parsed.data.scheduledTime ?? null, parsed.data.estimatedMinutes]
    );
    for (let i = 0; i < parsed.data.steps.length; i++) {
      const st = parsed.data.steps[i]!;
      const sc = st.scriptureSlug
        ? await tx.query<{ id: string }>('SELECT id FROM scriptures WHERE slug = $1 LIMIT 1', [st.scriptureSlug])
        : { rows: [] as Array<{ id: string }> };
      await tx.query(
        `INSERT INTO routine_steps (id, routine_id, position, step_type, title, scripture_id, scripture_slug, duration_minutes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [newId(), id, i, st.stepType, st.title, sc.rows[0]?.id ?? null, st.scriptureSlug ?? null, st.durationMinutes]
      );
    }
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Routine id required' }, { status: 400 });
  const db = getDb();
  await db.query('DELETE FROM routines WHERE id = $1 AND user_id = $2', [id, user.userId]);
  return NextResponse.json({ ok: true });
}
