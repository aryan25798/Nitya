import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb } from '@/lib/db/client';
import { generateToken, hashPassword, newId } from '@/lib/security/password';
import { cookieOptions, createUserSession, USER_SESSION_COOKIE } from '@/lib/security/session';
import { getClientIp } from '@/lib/security/rate-limit';
import { writeAuditLog } from '@/lib/audit/logger';

const OAUTH_STATE_COOKIE = 'nd_oauth_state';

function failRedirect(origin: string, code: string) {
  const res = NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(code)}`, origin));
  res.cookies.set(OAUTH_STATE_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const returnedState = url.searchParams.get('state');
  const errorParam = url.searchParams.get('error');

  if (errorParam || !code || !returnedState) {
    return failRedirect(url.origin, 'google_cancelled');
  }

  const jar = await cookies();
  const rawCookie = jar.get(OAUTH_STATE_COOKIE)?.value;
  if (!rawCookie) {
    return failRedirect(url.origin, 'google_state_invalid');
  }

  let saved: { state: string; codeVerifier: string; nextPath: string };
  try {
    saved = JSON.parse(rawCookie);
  } catch {
    return failRedirect(url.origin, 'google_state_invalid');
  }

  if (!saved.state || saved.state !== returnedState) {
    return failRedirect(url.origin, 'google_state_invalid');
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return failRedirect(url.origin, 'google_not_configured');
  }

  const redirectUri = `${url.origin}/api/auth/google/callback`;
  let tokenData: { access_token?: string };
  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
        code_verifier: saved.codeVerifier,
      }),
    });
    if (!tokenRes.ok) return failRedirect(url.origin, 'google_exchange_failed');
    tokenData = (await tokenRes.json()) as { access_token?: string };
  } catch {
    return failRedirect(url.origin, 'google_exchange_failed');
  }

  if (!tokenData.access_token) {
    return failRedirect(url.origin, 'google_exchange_failed');
  }

  let profile: { sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string };
  try {
    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!infoRes.ok) return failRedirect(url.origin, 'google_profile_failed');
    profile = (await infoRes.json()) as typeof profile;
  } catch {
    return failRedirect(url.origin, 'google_profile_failed');
  }

  if (!profile.sub || !profile.email || profile.email_verified !== true) {
    return failRedirect(url.origin, 'google_email_unverified');
  }

  const email = profile.email.trim().toLowerCase();
  const displayName = (profile.name || email.split('@')[0] || 'Devotee').slice(0, 80);
  const avatarUrl = profile.picture && profile.picture.startsWith('https://') ? profile.picture : null;
  const db = getDb();

  const existing = await db.query<{ id: string; status: string }>(
    'SELECT id, status FROM users WHERE google_sub = $1 OR LOWER(email) = LOWER($2) LIMIT 1',
    [profile.sub, email]
  );

  let userId: string;
  if (existing.rows[0]) {
    if (existing.rows[0].status !== 'active') {
      return failRedirect(url.origin, 'account_suspended');
    }
    userId = existing.rows[0].id;
    await db.query(
      `UPDATE users SET google_sub = $1, email_verified = TRUE, auth_provider = 'google', avatar_url = COALESCE($2, avatar_url), last_login_at = NOW(), updated_at = NOW() WHERE id = $3`,
      [profile.sub, avatarUrl, userId]
    );
  } else {
    userId = newId();
    const randomPw = generateToken(32);
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO users (id, email, password_hash, status, email_verified, auth_provider, google_sub, avatar_url, last_login_at)
         VALUES ($1,$2,$3,'active',TRUE,'google',$4,$5,NOW())`,
        [userId, email, hashPassword(randomPw), profile.sub, avatarUrl]
      );
      await tx.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [userId, displayName]);
      await tx.query(`INSERT INTO user_preferences (user_id) VALUES ($1)`, [userId]);
      await tx.query(`INSERT INTO japamala_goals (id, user_id, daily_malas) VALUES ($1,$2,1)`, [newId(), userId]);
    });
  }

  const session = await createUserSession(userId, {
    ip: getClientIp(req),
    userAgent: req.headers.get('user-agent'),
  });

  await writeAuditLog({
    actorType: 'user',
    actorId: userId,
    actorEmail: email,
    action: 'user.login_google',
    targetEntity: 'users',
    targetId: userId,
    result: 'success',
    ipAddress: getClientIp(req),
  });

  const safeNext =
    saved.nextPath && saved.nextPath.startsWith('/') && !saved.nextPath.startsWith('//') && !saved.nextPath.startsWith('/superadmin')
      ? saved.nextPath
      : '/';

  const res = NextResponse.redirect(new URL(safeNext, url.origin));
  res.cookies.set(OAUTH_STATE_COOKIE, '', { path: '/', maxAge: 0 });
  res.cookies.set(USER_SESSION_COOKIE, session.token, cookieOptions(session.expiresAt));
  return res;
}
