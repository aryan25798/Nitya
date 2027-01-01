import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { verifyPassword } from '@/lib/security/password';
import { verifyTotpCode } from '@/lib/security/totp';
import { ADMIN_SESSION_COOKIE, cookieOptions, createAdminSession } from '@/lib/security/session';
import { checkRateLimitAsync, getClientIp } from '@/lib/security/rate-limit';
import { writeAuditLog } from '@/lib/audit/logger';

const LoginSchema = z.object({
  email: z.string().min(2).max(255),
  password: z.string().min(1),
  totpCode: z.string().optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`admin:login:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many administrator login attempts' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid login payload' }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const db = getDb();
  const res = await db.query<{
    id: string;
    email: string;
    password_hash: string;
    display_name: string;
    role_id: string;
    role_name: string;
    role_display_name: string;
    status: string;
    mfa_enabled: boolean;
    mfa_secret: string | null;
  }>(
    `SELECT a.id, a.email, a.password_hash, a.display_name, a.role_id,
            r.name AS role_name, r.display_name AS role_display_name,
            a.status, a.mfa_enabled, a.mfa_secret
     FROM admin_users a
     JOIN admin_roles r ON r.id = a.role_id
     WHERE LOWER(a.email) = LOWER($1) LIMIT 1`,
    [email]
  );

  const admin = res.rows[0];
  if (!admin || !verifyPassword(parsed.data.password, admin.password_hash)) {
    await writeAuditLog({
      actorType: 'admin',
      actorEmail: email,
      action: 'admin.login',
      targetEntity: 'admin_users',
      result: 'failure',
      reason: 'Invalid credentials',
      ipAddress: ip,
    });
    return NextResponse.json({ error: 'Invalid administrator credentials' }, { status: 401 });
  }

  if (admin.status !== 'active') {
    await writeAuditLog({
      actorType: 'admin',
      actorId: admin.id,
      actorEmail: admin.email,
      action: 'admin.login',
      targetEntity: 'admin_users',
      targetId: admin.id,
      result: 'denied',
      reason: `Admin status is ${admin.status}`,
      ipAddress: ip,
    });
    return NextResponse.json({ error: 'Administrator account is not active' }, { status: 403 });
  }

  let mfaVerified = true;
  if (admin.mfa_enabled && admin.mfa_secret) {
    if (!parsed.data.totpCode) {
      return NextResponse.json({ mfaRequired: true, error: 'MFA verification code required' }, { status: 401 });
    }
    mfaVerified = verifyTotpCode(admin.mfa_secret, parsed.data.totpCode);
    if (!mfaVerified) {
      await writeAuditLog({
        actorType: 'admin',
        actorId: admin.id,
        actorEmail: admin.email,
        action: 'admin.mfa_verify',
        targetEntity: 'admin_users',
        targetId: admin.id,
        result: 'failure',
        reason: 'Invalid TOTP code',
        ipAddress: ip,
      });
      return NextResponse.json({ mfaRequired: true, error: 'Invalid MFA code' }, { status: 401 });
    }
  }

  await db.query('UPDATE admin_users SET last_login_at = NOW() WHERE id = $1', [admin.id]);
  const session = await createAdminSession(admin.id, mfaVerified, {
    ip,
    userAgent: req.headers.get('user-agent'),
  });

  const permRes = await db.query<{ code: string }>(
    `SELECT p.code FROM admin_role_permissions rp JOIN admin_permissions p ON p.id = rp.permission_id WHERE rp.role_id = $1`,
    [admin.role_id]
  );

  await writeAuditLog({
    actorType: 'admin',
    actorId: admin.id,
    actorEmail: admin.email,
    action: 'admin.login',
    targetEntity: 'admin_users',
    targetId: admin.id,
    result: 'success',
    ipAddress: ip,
  });

  const response = NextResponse.json({
    admin: {
      id: admin.id,
      email: admin.email,
      displayName: admin.display_name,
      roleName: admin.role_name,
      roleDisplayName: admin.role_display_name,
      mfaEnabled: admin.mfa_enabled,
      permissions: permRes.rows.map((p) => p.code),
    },
  });
  response.cookies.set(ADMIN_SESSION_COOKIE, session.token, cookieOptions(session.expiresAt, 'strict'));
  return response;
}
