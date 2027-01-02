import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';
import { getVapidPublicKey, isVapidConfigured } from '@/lib/push/vapid';

const SubscribeSchema = z.object({
  endpoint: z.string().url().refine((u) => u.startsWith('https://'), 'Push endpoint must use HTTPS'),
  keys: z.object({
    p256dh: z.string().min(10).max(500),
    auth: z.string().min(5).max(200),
  }),
});

export async function GET() {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const db = getDb();
  const [subRes, notifRes] = await Promise.all([
    db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM push_subscriptions WHERE user_id = $1 AND is_active = TRUE`,
      [user.userId]
    ),
    db.query<{
      id: string;
      title: string;
      body: string;
      href: string | null;
      read_at: string | null;
      created_at: string;
    }>(
      `SELECT id, title, body, href, read_at, created_at
       FROM user_notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 20`,
      [user.userId]
    ),
  ]);

  return NextResponse.json(
    {
      configured: isVapidConfigured(),
      publicKey: getVapidPublicKey(),
      subscribed: Number(subRes.rows[0]?.count || 0) > 0,
      unreadNotifications: notifRes.rows.filter((n) => !n.read_at).length,
      notifications: notifRes.rows,
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export async function POST(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = SubscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid push subscription payload' }, { status: 400 });
  }

  const db = getDb();
  await db.query(
    `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, user_agent, is_active, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,TRUE,NOW())
     ON CONFLICT (endpoint) DO UPDATE SET
       user_id = EXCLUDED.user_id,
       p256dh = EXCLUDED.p256dh,
       auth = EXCLUDED.auth,
       is_active = TRUE,
       updated_at = NOW()`,
    [
      newId(),
      user.userId,
      parsed.data.endpoint,
      parsed.data.keys.p256dh,
      parsed.data.keys.auth,
      req.headers.get('user-agent')?.slice(0, 240) || null,
    ]
  );

  return NextResponse.json({ ok: true, subscribed: true }, { status: 201 });
}

export async function DELETE() {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const db = getDb();
  await db.query(`DELETE FROM push_subscriptions WHERE user_id = $1`, [user.userId]);
  return NextResponse.json({ ok: true, subscribed: false });
}

export async function PATCH() {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const db = getDb();
  await db.query(
    `UPDATE user_notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL`,
    [user.userId]
  );
  return NextResponse.json({ ok: true });
}
