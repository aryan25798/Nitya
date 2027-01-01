import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { isValidUuid } from '@/lib/security/sanitize';

const PatchSchema = z.object({
  status: z.enum(['active', 'paused', 'cancelled']).optional(),
  timeOfDay: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  title: z.string().min(1).max(120).optional(),
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid reminder identifier' }, { status: 400 });
  const body = await req.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid update' }, { status: 400 });

  const db = getDb();
  await db.query(
    `UPDATE reminders
     SET status = COALESCE($1, status),
         time_of_day = COALESCE($2, time_of_day),
         title = COALESCE($3, title),
         updated_at = NOW()
     WHERE id = $4 AND user_id = $5`,
    [parsed.data.status ?? null, parsed.data.timeOfDay ?? null, parsed.data.title ?? null, id, user.userId]
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid reminder identifier' }, { status: 400 });
  const db = getDb();
  await db.query(`UPDATE reminders SET status = 'cancelled', updated_at = NOW() WHERE id = $1 AND user_id = $2`, [id, user.userId]);
  return NextResponse.json({ ok: true });
}
