import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';

const SessionSchema = z.object({
  clientSessionId: z.string().min(1).max(120),
  mantraName: z.string().min(1).max(120).default('Om Namah Shivaya'),
  beadCount: z.number().int().min(0).max(100000),
  completedMalas: z.number().int().min(0).max(1000),
  durationSeconds: z.number().int().min(0).max(86400).default(0),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function GET() {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const db = getDb();
  const res = await db.query(
    `SELECT id, client_session_id, mantra_name, bead_count, completed_malas, duration_seconds, session_date, updated_at
     FROM japamala_sessions WHERE user_id = $1 ORDER BY session_date DESC, updated_at DESC LIMIT 60`,
    [user.userId]
  );
  return NextResponse.json({ guest: false, items: res.rows });
}

export async function POST(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = SessionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid session payload' }, { status: 400 });

  const db = getDb();
  const sessionDate = parsed.data.sessionDate || new Date().toISOString().slice(0, 10);
  await db.query(
    `INSERT INTO japamala_sessions (id, user_id, client_session_id, mantra_name, bead_count, completed_malas, duration_seconds, session_date)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (user_id, client_session_id)
     DO UPDATE SET
       bead_count = GREATEST(japamala_sessions.bead_count, EXCLUDED.bead_count),
       completed_malas = GREATEST(japamala_sessions.completed_malas, EXCLUDED.completed_malas),
       duration_seconds = GREATEST(japamala_sessions.duration_seconds, EXCLUDED.duration_seconds),
       updated_at = NOW()`,
    [
      newId(),
      user.userId,
      parsed.data.clientSessionId,
      parsed.data.mantraName,
      parsed.data.beadCount,
      parsed.data.completedMalas,
      parsed.data.durationSeconds,
      sessionDate,
    ]
  );
  return NextResponse.json({ ok: true }, { status: 201 });
}
