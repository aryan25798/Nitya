import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { checkRateLimitAsync, getClientIp } from '@/lib/security/rate-limit';
import { writeAuditLog } from '@/lib/audit/logger';

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required to export personal data' }, { status: 401 });
  }

  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`auth:export:${user.userId}:${ip}`, 5, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Export rate limit exceeded. Please try again later.' }, { status: 429 });
  }

  const db = getDb();
  const [
    account,
    profile,
    preferences,
    playlists,
    routines,
    bookmarks,
    readingHistory,
    japamalaSessions,
    japamalaGoals,
    reminders,
    nityaEntries,
    sankalpas,
    conversations,
  ] = await Promise.all([
    db.query(
      'SELECT id, email, status, email_verified, last_login_at, created_at, updated_at FROM users WHERE id = $1 LIMIT 1',
      [user.userId]
    ),
    db.query('SELECT * FROM user_profiles WHERE user_id = $1 LIMIT 1', [user.userId]),
    db.query('SELECT * FROM user_preferences WHERE user_id = $1 LIMIT 1', [user.userId]),
    db.query('SELECT * FROM playlists WHERE user_id = $1 ORDER BY created_at ASC', [user.userId]),
    db.query('SELECT * FROM routines WHERE user_id = $1 ORDER BY created_at ASC', [user.userId]),
    db.query('SELECT * FROM bookmarks WHERE user_id = $1 ORDER BY created_at ASC', [user.userId]),
    db.query('SELECT * FROM reading_history WHERE user_id = $1 ORDER BY last_read_at DESC', [user.userId]),
    db.query('SELECT * FROM japamala_sessions WHERE user_id = $1 ORDER BY session_date DESC', [user.userId]),
    db.query('SELECT * FROM japamala_goals WHERE user_id = $1', [user.userId]),
    db.query('SELECT * FROM reminders WHERE user_id = $1 ORDER BY created_at DESC', [user.userId]),
    db.query('SELECT * FROM nitya_entries WHERE user_id = $1 ORDER BY display_order ASC, created_at DESC', [user.userId]),
    db.query('SELECT * FROM sankalpas WHERE user_id = $1 ORDER BY created_at DESC', [user.userId]),
    db.query(
      'SELECT id, title, provider, model, status, total_tokens, created_at, last_activity_at FROM ai_conversations WHERE user_id = $1 ORDER BY created_at ASC',
      [user.userId]
    ),
  ]);

  const playlistIds = playlists.rows.map((p) => String((p as Record<string, unknown>).id));
  const routineIds = routines.rows.map((r) => String((r as Record<string, unknown>).id));
  const convIds = conversations.rows.map((c) => String((c as Record<string, unknown>).id));

  const [playlistItems, routineSteps, aiMessages] = await Promise.all([
    playlistIds.length > 0
      ? db.query('SELECT * FROM playlist_items WHERE playlist_id = ANY($1::uuid[]) ORDER BY position ASC', [playlistIds])
      : Promise.resolve({ rows: [] }),
    routineIds.length > 0
      ? db.query('SELECT * FROM routine_steps WHERE routine_id = ANY($1::uuid[]) ORDER BY position ASC', [routineIds])
      : Promise.resolve({ rows: [] }),
    convIds.length > 0
      ? db.query(
          'SELECT id, conversation_id, role, content, provider, model, created_at FROM ai_messages WHERE conversation_id = ANY($1::uuid[]) ORDER BY created_at ASC',
          [convIds]
        )
      : Promise.resolve({ rows: [] }),
  ]);

  await writeAuditLog({
    actorType: 'user',
    actorId: user.userId,
    actorEmail: user.email,
    action: 'user.self_data_export',
    targetEntity: 'users',
    targetId: user.userId,
    result: 'success',
    ipAddress: ip,
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    standard: 'DPDP Act 2023 Data Principal Export',
    account: account.rows[0] ?? null,
    profile: profile.rows[0] ?? null,
    preferences: preferences.rows[0] ?? null,
    playlists: playlists.rows,
    playlistItems: playlistItems.rows,
    routines: routines.rows,
    routineSteps: routineSteps.rows,
    bookmarks: bookmarks.rows,
    readingHistory: readingHistory.rows,
    japamalaSessions: japamalaSessions.rows,
    japamalaGoals: japamalaGoals.rows,
    reminders: reminders.rows,
    nityaEntries: nityaEntries.rows,
    sankalpas: sankalpas.rows,
    aiConversations: conversations.rows,
    aiMessages: aiMessages.rows,
  };

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="nityadham-personal-data-${user.userId.slice(0, 8)}.json"`,
      'Cache-Control': 'no-store, private',
    },
  });
}
