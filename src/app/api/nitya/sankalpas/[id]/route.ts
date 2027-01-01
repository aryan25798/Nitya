import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';

const UpdateSankalpaSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  targetDays: z.union([z.literal(11), z.literal(21), z.literal(40), z.literal(108)]).optional(),
  status: z.enum(['active', 'completed', 'paused']).optional(),
  toggleDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = UpdateSankalpaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid Sankalpa update payload' }, { status: 400 });
  }

  const db = getDb();
  const existing = await db.query<{
    id: string;
    title: string;
    target_days: number;
    completed_dates: string[];
    status: string;
  }>(
    `SELECT id, title, target_days, completed_dates, status FROM sankalpas WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [id, user.userId]
  );
  const row = existing.rows[0];
  if (!row) return NextResponse.json({ error: 'Sankalpa not found' }, { status: 404 });

  const nextTitle = parsed.data.title?.trim() ?? row.title;
  const nextTarget = parsed.data.targetDays ?? row.target_days;
  let nextDates = Array.isArray(row.completed_dates) ? [...row.completed_dates] : [];
  if (parsed.data.toggleDate) {
    const dt = parsed.data.toggleDate;
    nextDates = nextDates.includes(dt) ? nextDates.filter((d) => d !== dt) : [...nextDates, dt];
  }
  const nextStatus =
    parsed.data.status ?? (nextDates.length >= nextTarget ? 'completed' : row.status === 'completed' ? 'active' : row.status);

  const upd = await db.query(
    `UPDATE sankalpas
     SET title = $1, target_days = $2, completed_dates = $3::jsonb, status = $4, updated_at = NOW()
     WHERE id = $5 AND user_id = $6
     RETURNING id, title, target_days, completed_dates, started_date, status, created_at, updated_at`,
    [nextTitle, nextTarget, JSON.stringify(nextDates), nextStatus, id, user.userId]
  );

  return NextResponse.json({ item: upd.rows[0], ok: true });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { id } = await context.params;
  const db = getDb();
  const res = await db.query<{ id: string }>(
    `DELETE FROM sankalpas WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, user.userId]
  );
  if (!res.rows[0]) return NextResponse.json({ error: 'Sankalpa not found' }, { status: 404 });
  return NextResponse.json({ ok: true, removedId: res.rows[0].id });
}
