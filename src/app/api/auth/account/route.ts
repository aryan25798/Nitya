import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession, USER_SESSION_COOKIE } from '@/lib/security/session';
import { verifyPassword } from '@/lib/security/password';
import { checkRateLimitAsync, getClientIp } from '@/lib/security/rate-limit';
import { writeAuditLog } from '@/lib/audit/logger';

const DeleteAccountSchema = z.object({
  password: z.string().optional(),
  confirmPhrase: z.literal('DELETE MY ACCOUNT'),
});

export async function DELETE(req: Request) {
  const user = await getUserSession();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`auth:delete:${user.userId}:${ip}`, 5, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many deletion attempts. Please pause.' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = DeleteAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please type "DELETE MY ACCOUNT" exactly to confirm erasure.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const uRes = await db.query<{ password_hash: string; auth_provider: string | null }>(
    'SELECT password_hash, auth_provider FROM users WHERE id = $1 LIMIT 1',
    [user.userId]
  );
  const row = uRes.rows[0];
  if (!row) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }

  // Google OAuth users do not hold a local password; email/password accounts MUST confirm password.
  if (row.auth_provider !== 'google') {
    if (!parsed.data.password || !verifyPassword(parsed.data.password, row.password_hash)) {
      return NextResponse.json({ error: 'Incorrect password' }, { status: 403 });
    }
  }

  await db.transaction(async (tx) => {
    await tx.query('DELETE FROM user_sessions WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM reminders WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM japamala_sessions WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM japamala_goals WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM reading_history WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM bookmarks WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM nitya_entries WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM sankalpas WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM routine_completions WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM routines WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM playlists WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM ai_conversations WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM user_preferences WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM user_profiles WHERE user_id = $1', [user.userId]);
    await tx.query('DELETE FROM users WHERE id = $1', [user.userId]);
  });

  // Anonymized erasure event — stores only UUID actorId, never email PII
  await writeAuditLog({
    actorType: 'user',
    actorId: user.userId,
    action: 'user.self_account_deleted',
    targetEntity: 'users',
    targetId: user.userId,
    reason: 'Data Principal erasure request (DPDP Act 2023)',
    result: 'success',
  });

  const res = NextResponse.json({ ok: true, deleted: true });
  res.cookies.set(USER_SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
