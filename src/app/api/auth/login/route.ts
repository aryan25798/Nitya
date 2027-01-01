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
    return NextResponse.json({ error: 'Too many login attempts. Please wait a moment.' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid email or password format.' }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const db = getDb();
  const res = await db.query<{
    id: string;
    email: string;
    password_hash: string;
    status: string;
    email_verified: boolean;
    auth_provider: string;
    display_name: string | null;
  }>(
    `SELECT u.id, u.email, u.password_hash, u.status, u.email_verified, u.auth_provider, p.display_name
     FROM users u
     LEFT JOIN user_profiles p ON p.user_id = u.id
     WHERE LOWER(u.email) = LOWER($1) LIMIT 1`,
    [email]
  );

  const user = res.rows[0];
  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  }

  if (user.status !== 'active') {
    return NextResponse.json({ error: 'This account is currently unavailable.' }, { status: 403 });
  }

  // Strictly block unverified email/password accounts from accessing the platform
  if (!user.email_verified) {
    return NextResponse.json(
      {
        error: 'Please verify your email address before signing in.',
        emailUnverified: true,
      },
      { status: 403 }
    );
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
    user: {
      id: user.id,
      email: user.email,
      displayName: user.display_name || user.email.split('@')[0],
      authProvider: user.auth_provider,
      emailVerified: true,
    },
  });
  response.cookies.set(USER_SESSION_COOKIE, session.token, cookieOptions(session.expiresAt));
  return response;
}
