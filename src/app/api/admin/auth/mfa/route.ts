import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { buildOtpAuthUrl, generateTotpSecret, verifyTotpCode } from '@/lib/security/totp';
import { writeAuditLog } from '@/lib/audit/logger';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const secret = generateTotpSecret();
  return NextResponse.json({
    mfaEnabled: auth.admin.mfaEnabled,
    secret,
    otpAuthUrl: buildOtpAuthUrl(auth.admin.email, secret),
  });
}

const EnableSchema = z.object({
  action: z.enum(['enable', 'disable']),
  secret: z.string().optional(),
  code: z.string().optional(),
});

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const parsed = EnableSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid MFA request' }, { status: 400 });

  const db = getDb();
  if (parsed.data.action === 'enable') {
    if (!parsed.data.secret || !parsed.data.code) {
      return NextResponse.json({ error: 'Secret and 6-digit code are required' }, { status: 400 });
    }
    if (!verifyTotpCode(parsed.data.secret, parsed.data.code)) {
      return NextResponse.json({ error: 'Invalid verification code' }, { status: 400 });
    }
    await db.query('UPDATE admin_users SET mfa_enabled = TRUE, mfa_secret = $1, updated_at = NOW() WHERE id = $2', [
      parsed.data.secret,
      auth.admin.adminId,
    ]);
    await db.query('UPDATE admin_sessions SET mfa_verified = TRUE WHERE id = $1', [auth.admin.sessionId]);
    await writeAuditLog({
      actorType: 'admin',
      actorId: auth.admin.adminId,
      actorEmail: auth.admin.email,
      action: 'admin.mfa_enabled',
      targetEntity: 'admin_users',
      targetId: auth.admin.adminId,
      result: 'success',
    });
    return NextResponse.json({ ok: true, mfaEnabled: true });
  }

  await db.query('UPDATE admin_users SET mfa_enabled = FALSE, mfa_secret = NULL, updated_at = NOW() WHERE id = $1', [
    auth.admin.adminId,
  ]);
  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'admin.mfa_disabled',
    targetEntity: 'admin_users',
    targetId: auth.admin.adminId,
    result: 'success',
  });
  return NextResponse.json({ ok: true, mfaEnabled: false });
}
