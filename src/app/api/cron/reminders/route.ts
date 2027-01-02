import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { getLocalizedReminderMessage } from '@/lib/i18n/reminders';
import { isVapidConfigured, sendTickleWebPush } from '@/lib/push/vapid';
import type { AppLanguage } from '@/lib/i18n/types';

async function isAuthorizedCron(req: Request): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get('authorization')?.trim();
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) return true;

  const admin = await requireAdmin('reminders.manage');
  return admin.ok;
}

export async function GET(req: Request) {
  if (!(await isAuthorizedCron(req))) {
    return NextResponse.json({ error: 'Unauthorized cron dispatch' }, { status: 401 });
  }

  const db = getDb();
  const res = await db.query<{
    id: string;
    user_id: string;
    title: string;
    scripture_slug: string | null;
    time_of_day: string;
    language_code: string | null;
  }>(
    `SELECT id, user_id, title, scripture_slug, time_of_day, language_code
     FROM reminders
     WHERE status = 'active'
       AND (last_delivered_at IS NULL OR last_delivered_at < NOW() - INTERVAL '20 hours')
     ORDER BY created_at ASC
     LIMIT 100`
  );

  let notified = 0;
  let pushSent = 0;
  let pushFailed = 0;
  const vapidReady = isVapidConfigured();

  for (const r of res.rows) {
    const lang = (r.language_code === 'hi' || r.language_code === 'hinglish' || r.language_code === 'sa'
      ? r.language_code
      : 'en') as AppLanguage;
    const message = getLocalizedReminderMessage(r.title, r.time_of_day, lang);
    const href = r.scripture_slug ? `/reader/${r.scripture_slug}` : '/nitya';

    await db.query(
      `INSERT INTO user_notifications (id, user_id, reminder_id, title, body, href)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [newId(), r.user_id, r.id, r.title, message, href]
    );
    notified++;

    let deliveryStatus = 'in_app_delivered';
    if (vapidReady) {
      const subs = await db.query<{ endpoint: string }>(
        `SELECT endpoint FROM push_subscriptions WHERE user_id = $1 AND is_active = TRUE`,
        [r.user_id]
      );
      for (const s of subs.rows) {
        const result = await sendTickleWebPush(s.endpoint).catch(() => ({ ok: false, status: 0 }));
        if (result.ok) {
          pushSent++;
          deliveryStatus = 'push_delivered';
        } else {
          pushFailed++;
          if (result.status === 404 || result.status === 410) {
            await db.query(`UPDATE push_subscriptions SET is_active = FALSE WHERE endpoint = $1`, [s.endpoint]);
          }
        }
      }
    }

    await db.query(
      `UPDATE reminders SET last_delivery_status = $1, last_delivered_at = NOW(), updated_at = NOW() WHERE id = $2`,
      [deliveryStatus, r.id]
    );
  }

  return NextResponse.json({
    ok: true,
    checked: res.rows.length,
    notified,
    vapidConfigured: vapidReady,
    pushSent,
    pushFailed,
  });
}

export async function POST(req: Request) {
  return GET(req);
}
