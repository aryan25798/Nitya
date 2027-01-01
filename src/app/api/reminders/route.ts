import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';

const ReminderSchema = z.object({
  title: z.string().min(1).max(120),
  scriptureSlug: z.string().optional(),
  timeOfDay: z.string().regex(/^\d{2}:\d{2}$/),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).default([0, 1, 2, 3, 4, 5, 6]),
  timezone: z.string().default('Asia/Kolkata'),
});

export async function GET() {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const db = getDb();
  const res = await db.query(
    `SELECT id, title, scripture_slug, time_of_day, days_of_week, timezone, status, last_delivery_status, created_at
     FROM reminders WHERE user_id = $1 AND status <> 'cancelled' ORDER BY time_of_day ASC`,
    [user.userId]
  );
  return NextResponse.json({ guest: false, items: res.rows });
}

export async function POST(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = ReminderSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid reminder' }, { status: 400 });
  const db = getDb();
  const id = newId();
  await db.query(
    `INSERT INTO reminders (id, user_id, title, scripture_slug, time_of_day, days_of_week, timezone, status)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,'active')`,
    [id, user.userId, parsed.data.title, parsed.data.scriptureSlug ?? null, parsed.data.timeOfDay, JSON.stringify(parsed.data.daysOfWeek), parsed.data.timezone]
  );
  return NextResponse.json({ id, ok: true }, { status: 201 });
}
