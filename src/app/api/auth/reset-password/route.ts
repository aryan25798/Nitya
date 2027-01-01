import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { hashPassword, sha256 } from '@/lib/security/password';
import { revokeAllUserSessions } from '@/lib/security/session';
import { checkRateLimitAsync, getClientIp } from '@/lib/security/rate-limit';
import { writeAuditLog } from '@/lib/audit/logger';

const ResetSchema = z.object({
  token: z.string().min(16).max(256),
  password: z.string().min(8).max(128),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`auth:reset:${ip}`, 10, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many attempts. Please wait a moment.' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = ResetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please provide a valid reset link and a password of at least 8 characters.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const res = await db.query<{ id: string; user_id: string }>(
    `SELECT id, user_id FROM password_reset_tokens
     WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
     LIMIT 1`,
    [sha256(parsed.data.token)]
  );
  const tok = res.rows[0];
  if (!tok) {
    return NextResponse.json({ error: 'This password reset link is invalid or has expired.' }, { status: 400 });
  }

  await db.transaction(async (tx) => {
    await tx.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1', [tok.id]);
    await tx.query(
      'UPDATE users SET password_hash = $1, email_verified = TRUE, updated_at = NOW() WHERE id = $2',
      [hashPassword(parsed.data.password), tok.user_id]
    );
  });

  // Revoke ALL active sessions so compromised sessions cannot persist after password reset
  await revokeAllUserSessions(tok.user_id);

  await writeAuditLog({
    actorType: 'user',
    actorId: tok.user_id,
    action: 'user.password_reset',
    targetEntity: 'users',
    targetId: tok.user_id,
    result: 'success',
    ipAddress: ip,
  });

  return NextResponse.json({ ok: true, message: 'Password updated successfully. Please sign in.' });
}
