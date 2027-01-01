import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ADMIN_SESSION_COOKIE, getAdminSession, revokeAdminSession } from '@/lib/security/session';
import { writeAuditLog } from '@/lib/audit/logger';

export async function POST() {
  const admin = await getAdminSession();
  const jar = await cookies();
  await revokeAdminSession(jar.get(ADMIN_SESSION_COOKIE)?.value);

  if (admin) {
    await writeAuditLog({
      actorType: 'admin',
      actorId: admin.adminId,
      actorEmail: admin.email,
      action: 'admin.logout',
      targetEntity: 'admin_sessions',
      targetId: admin.sessionId,
      result: 'success',
    });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_SESSION_COOKIE);
  return res;
}
