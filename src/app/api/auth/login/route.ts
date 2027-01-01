import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { verifyPassword } from '@/lib/security/password';
import { createUserSession, cookieOptions, USER_SESSION_COOKIE } from '@/lib/security/session';
import { checkRateLimitAsync, getClientIp } from '@/lib/security/rate-limit';
import { writeAuditLog } from '@/lib/audit/logger';

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`auth:login:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many login attempts' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid credentials payload' }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const db = getDb();
  const res = await db.query<{
    id: string;
    email: string;
    password_hash: string;
    status: string;
    display_name: string | null;
  }>(
    `SELECT u.id, u.email, u.password_hash, u.status, p.display_name
     FROM users u
     LEFT JOIN user_profiles p ON p.user_id = u.id
     WHERE u.email = $1 LIMIT 1`,
    [email]
  );

  const user = res.rows[0];
  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  }

  if (user.status !== 'active') {
    return NextResponse.json({ error: `Account is currently ${user.status}` }, { status: 403 });
  }

  await db.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);
  const session = await createUserSession(user.id, {
    ip,
    userAgent: req.headers.get('user-agent'),
  });

  await writeAuditLog({
    actorType: 'user',
    actorId: user.id,
    actorEmail: user.email,
    action: 'user.login',
    targetEntity: 'users',
    targetId: user.id,
    result: 'success',
    ipAddress: ip,
  });

  const response = NextResponse.json({
    user: { id: user.id, email: user.email, displayName: user.display_name || user.email.split('@')[0] },
  });
  response.cookies.set(USER_SESSION_COOKIE, session.token, cookieOptions(session.expiresAt));
  return response;
}
