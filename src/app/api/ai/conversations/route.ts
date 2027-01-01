import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';

export async function GET() {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const db = getDb();
  const res = await db.query(
    `SELECT id, title, provider, model, status, message_count, total_tokens, last_activity_at, created_at
     FROM ai_conversations WHERE user_id = $1 ORDER BY last_activity_at DESC LIMIT 30`,
    [user.userId]
  );
  return NextResponse.json({ guest: false, items: res.rows });
}
