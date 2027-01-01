import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';

const GoalSchema = z.object({
  dailyMalas: z.number().int().min(1).max(108),
  preferredMantra: z.string().min(1).max(120),
});

export async function GET() {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ goal: { daily_malas: 1, preferred_mantra: 'Om Namah Shivaya' }, guest: true });
  const db = getDb();
  const res = await db.query('SELECT daily_malas, preferred_mantra, updated_at FROM japamala_goals WHERE user_id = $1 LIMIT 1', [user.userId]);
  return NextResponse.json({
    guest: false,
    goal: res.rows[0] ?? { daily_malas: 1, preferred_mantra: 'Om Namah Shivaya' },
  });
}

export async function PUT(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = GoalSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid goal' }, { status: 400 });
  const db = getDb();
  await db.query(
    `INSERT INTO japamala_goals (id, user_id, daily_malas, preferred_mantra, updated_at)
     VALUES ($1,$2,$3,$4,NOW())
     ON CONFLICT (user_id) DO UPDATE SET daily_malas = EXCLUDED.daily_malas, preferred_mantra = EXCLUDED.preferred_mantra, updated_at = NOW()`,
    [newId(), user.userId, parsed.data.dailyMalas, parsed.data.preferredMantra]
  );
  return NextResponse.json({ ok: true });
}
