import { cookies } from 'next/headers';
import { getDb } from '@/lib/db/client';
import { generateToken, newId, sha256 } from './password';

export const USER_SESSION_COOKIE = 'nd_user_session';
export const ADMIN_SESSION_COOKIE = 'nd_admin_session';

const USER_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export interface AuthenticatedUser {
  sessionId: string;
  userId: string;
  email: string;
  displayName: string;
  status: string;
  emailVerified: boolean;
  authProvider: string;
  avatarUrl?: string | null;
  preferredLanguage: 'hi' | 'hinglish' | 'en' | 'sa';
  aiLanguage: 'hi' | 'hinglish' | 'en' | 'sa';
  translationLanguage: 'hi' | 'hinglish' | 'en' | 'sa';
  preferredScript: string;
  city: string;
  ishtaDevata: string | null;
  panchangTradition: 'purnimanta' | 'amanta';
  onboardingCompleted: boolean;
}

export interface AuthenticatedAdmin {
  sessionId: string;
  adminId: string;
  email: string;
  displayName: string;
  roleId: string;
  roleName: string;
  roleDisplayName: string;
  mfaEnabled: boolean;
  mfaVerified: boolean;
  permissions: string[];
}

export async function createUserSession(
  userId: string,
  meta: { ip?: string | null; userAgent?: string | null } = {}
): Promise<{ token: string; sessionId: string; expiresAt: Date }> {
  const db = getDb();
  const token = generateToken(32);
  const sessionId = newId();
  const expiresAt = new Date(Date.now() + USER_SESSION_TTL_MS);

  await db.query(
    `INSERT INTO user_sessions (id, user_id, token_hash, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [sessionId, userId, sha256(token), meta.ip ?? null, meta.userAgent ?? null, expiresAt.toISOString()]
  );

  return { token, sessionId, expiresAt };
}

export async function getUserFromToken(token: string | undefined | null): Promise<AuthenticatedUser | null> {
  if (!token) return null;
  const db = getDb();
  const res = await db.query<{
    session_id: string;
    user_id: string;
    email: string;
    display_name: string | null;
    status: string;
    email_verified: boolean;
    auth_provider: string;
    avatar_url: string | null;
    preferred_language: string | null;
    ai_language: string | null;
    translation_language: string | null;
    preferred_script: string | null;
    city: string | null;
    ishta_devata: string | null;
    panchang_tradition: string | null;
    onboarding_completed: boolean | null;
  }>(
    `SELECT s.id AS session_id, u.id AS user_id, u.email, p.display_name, u.status,
            u.email_verified, u.auth_provider, u.avatar_url,
            p.preferred_language, p.ai_language, p.translation_language, p.preferred_script,
            p.city, p.ishta_devata, p.panchang_tradition, p.onboarding_completed
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN user_profiles p ON p.user_id = u.id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > NOW()
       AND u.status = 'active'
       AND u.email_verified = TRUE
     LIMIT 1`,
    [sha256(token)]
  );
  const row = res.rows[0];
  if (!row) return null;
  const safeLang = (val: string | null): 'hi' | 'hinglish' | 'en' | 'sa' =>
    val === 'hi' || val === 'hinglish' || val === 'en' || val === 'sa' ? val : 'en';
  return {
    sessionId: row.session_id,
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name || row.email.split('@')[0] || 'Devotee',
    status: row.status,
    emailVerified: row.email_verified,
    authProvider: row.auth_provider || 'email',
    avatarUrl: row.avatar_url,
    preferredLanguage: safeLang(row.preferred_language),
    aiLanguage: safeLang(row.ai_language ?? row.preferred_language),
    translationLanguage: safeLang(row.translation_language ?? row.preferred_language),
    preferredScript: row.preferred_script || 'Devanagari',
    city: row.city || 'New Delhi',
    ishtaDevata: row.ishta_devata ?? null,
    panchangTradition: row.panchang_tradition === 'amanta' ? 'amanta' : 'purnimanta',
    onboardingCompleted: row.onboarding_completed ?? true,
  };
}

export async function getUserSession(): Promise<AuthenticatedUser | null> {
  const jar = await cookies();
  return getUserFromToken(jar.get(USER_SESSION_COOKIE)?.value);
}

export async function revokeUserSession(token: string | undefined | null): Promise<void> {
  if (!token) return;
  const db = getDb();
  await db.query('UPDATE user_sessions SET revoked_at = NOW() WHERE token_hash = $1', [sha256(token)]);
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  const db = getDb();
  await db.query('UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
}

export async function createAdminSession(
  adminId: string,
  mfaVerified: boolean,
  meta: { ip?: string | null; userAgent?: string | null } = {}
): Promise<{ token: string; sessionId: string; expiresAt: Date }> {
  const db = getDb();
  const token = generateToken(32);
  const sessionId = newId();
  const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS);

  await db.query(
    `INSERT INTO admin_sessions (id, admin_id, token_hash, mfa_verified, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [sessionId, adminId, sha256(token), mfaVerified, meta.ip ?? null, meta.userAgent ?? null, expiresAt.toISOString()]
  );

  return { token, sessionId, expiresAt };
}

export async function getAdminFromToken(token: string | undefined | null): Promise<AuthenticatedAdmin | null> {
  if (!token) return null;
  const db = getDb();
  const res = await db.query<{
    session_id: string;
    admin_id: string;
    email: string;
    display_name: string;
    role_id: string;
    role_name: string;
    role_display_name: string;
    mfa_enabled: boolean;
    mfa_verified: boolean;
  }>(
    `SELECT s.id AS session_id, a.id AS admin_id, a.email, a.display_name,
            a.role_id, r.name AS role_name, r.display_name AS role_display_name,
            a.mfa_enabled, s.mfa_verified
     FROM admin_sessions s
     JOIN admin_users a ON a.id = s.admin_id
     JOIN admin_roles r ON r.id = a.role_id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > NOW()
       AND a.status = 'active'
     LIMIT 1`,
    [sha256(token)]
  );
  const row = res.rows[0];
  if (!row) return null;

  const permRes = await db.query<{ code: string }>(
    `SELECT p.code
     FROM admin_role_permissions rp
     JOIN admin_permissions p ON p.id = rp.permission_id
     WHERE rp.role_id = $1`,
    [row.role_id]
  );

  return {
    sessionId: row.session_id,
    adminId: row.admin_id,
    email: row.email,
    displayName: row.display_name,
    roleId: row.role_id,
    roleName: row.role_name,
    roleDisplayName: row.role_display_name,
    mfaEnabled: row.mfa_enabled,
    mfaVerified: row.mfa_verified,
    permissions: permRes.rows.map((p) => p.code),
  };
}

export async function getAdminSession(): Promise<AuthenticatedAdmin | null> {
  const jar = await cookies();
  return getAdminFromToken(jar.get(ADMIN_SESSION_COOKIE)?.value);
}

export async function revokeAdminSession(token: string | undefined | null): Promise<void> {
  if (!token) return;
  const db = getDb();
  await db.query('UPDATE admin_sessions SET revoked_at = NOW() WHERE token_hash = $1', [sha256(token)]);
}

export function cookieOptions(expiresAt: Date, sameSite: 'lax' | 'strict' = 'lax') {
  return {
    httpOnly: true,
    sameSite,
    secure: process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_COOKIES !== 'true',
    path: '/',
    expires: expiresAt,
  };
}
