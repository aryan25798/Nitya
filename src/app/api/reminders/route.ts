import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';
import { getLocalizedReminderMessage } from '@/lib/i18n/reminders';

const ReminderSchema = z.object({
  title: z.string().min(1).max(120),
  scriptureSlug: z.string().optional(),
  timeOfDay: z.string().regex(/^\d{2}:\d{2}$/),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).default([0, 1, 2, 3, 4, 5, 6]),
  timezone: z.string().default('Asia/Kolkata'),
  languageCode: z.enum(['hi', 'hinglish', 'en', 'sa']).optional(),
});

export async function GET() {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const db = getDb();
  const res = await db.query<{
    id: string;
    title: string;
    scripture_slug: string | null;
    time_of_day: string;
    days_of_week: unknown;
    timezone: string;
    status: string;
    language_code: string | null;
    last_delivery_status: string | null;
    created_at: string;
  }>(
    `SELECT id, title, scripture_slug, time_of_day, days_of_week, timezone, status, language_code, last_delivery_status, created_at
     FROM reminders WHERE user_id = $1 AND status <> 'cancelled' ORDER BY time_of_day ASC`,
    [user.userId]
  );
  return NextResponse.json({
    items: res.rows.map((r) => ({
      ...r,
      language_code: r.language_code || user.preferredLanguage,
      notificationMessage: getLocalizedReminderMessage(r.title, r.time_of_day, r.language_code || user.preferredLanguage),
    })),
  });
}

export async function POST(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = ReminderSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid reminder' }, { status: 400 });
  const langCode = parsed.data.languageCode || user.preferredLanguage;
  const db = getDb();
  const id = newId();
  await db.query(
    `INSERT INTO reminders (id, user_id, title, scripture_slug, time_of_day, days_of_week, timezone, language_code, status)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,'active')`,
    [id, user.userId, parsed.data.title, parsed.data.scriptureSlug ?? null, parsed.data.timeOfDay, JSON.stringify(parsed.data.daysOfWeek), parsed.data.timezone, langCode]
  );
  return NextResponse.json(
    {
      id,
      ok: true,
      languageCode: langCode,
      notificationMessage: getLocalizedReminderMessage(parsed.data.title, parsed.data.timeOfDay, langCode),
    },
    { status: 201 }
  );
}
