import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { hashPassword, newId } from '@/lib/security/password';
import { createUserSession, cookieOptions, USER_SESSION_COOKIE } from '@/lib/security/session';
import { checkRateLimitAsync, getClientIp } from '@/lib/security/rate-limit';
import { writeAuditLog } from '@/lib/audit/logger';

const RegisterSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  displayName: z.string().min(1).max(80).optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`auth:register:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many registration attempts' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input', details: parsed.error.flatten() }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const displayName = (parsed.data.displayName || email.split('@')[0] || 'Devotee').trim();
  const db = getDb();

  const existing = await db.query<{ id: string }>('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) {
    return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 });
  }

  const userId = newId();
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO users (id, email, password_hash, status) VALUES ($1,$2,$3,'active')`,
      [userId, email, hashPassword(parsed.data.password)]
    );
    await tx.query(
      `INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`,
      [userId, displayName]
    );
    await tx.query(
      `INSERT INTO user_preferences (user_id) VALUES ($1)`,
      [userId]
    );
    await tx.query(
      `INSERT INTO japamala_goals (id, user_id, daily_malas) VALUES ($1,$2,1)`,
      [newId(), userId]
    );
  });

  const session = await createUserSession(userId, {
    ip,
    userAgent: req.headers.get('user-agent'),
  });

  await writeAuditLog({
    actorType: 'user',
    actorId: userId,
    actorEmail: email,
    action: 'user.register',
    targetEntity: 'users',
    targetId: userId,
    result: 'success',
    ipAddress: ip,
  });

  const res = NextResponse.json({
    user: { id: userId, email, displayName },
  }, { status: 201 });
  res.cookies.set(USER_SESSION_COOKIE, session.token, cookieOptions(session.expiresAt));
  return res;
}
