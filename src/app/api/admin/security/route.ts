import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { writeAuditLog } from '@/lib/audit/logger';

export async function GET() {
  const auth = await requireAdmin('roles.manage');
  if (!auth.ok) return auth.response;
  const db = getDb();

  const [admins, roles, permissions, rolePerms, sessions] = await Promise.all([
    db.query(
      `SELECT a.id, a.email, a.display_name, a.status, a.mfa_enabled, a.last_login_at,
              a.role_id, r.name AS role_name, r.display_name AS role_display_name
       FROM admin_users a JOIN admin_roles r ON r.id = a.role_id
       ORDER BY a.email ASC`
    ),
    db.query('SELECT * FROM admin_roles ORDER BY name ASC'),
    db.query('SELECT * FROM admin_permissions ORDER BY category ASC, code ASC'),
    db.query('SELECT role_id, permission_id FROM admin_role_permissions'),
    db.query(
      `SELECT s.id, s.admin_id, a.email, s.mfa_verified, s.ip_address, s.expires_at, s.created_at
       FROM admin_sessions s JOIN admin_users a ON a.id = s.admin_id
       WHERE s.revoked_at IS NULL AND s.expires_at > NOW()
       ORDER BY s.created_at DESC LIMIT 50`
    ),
  ]);

  return NextResponse.json({
    admins: admins.rows,
    roles: roles.rows,
    permissions: permissions.rows,
    rolePermissions: rolePerms.rows,
    sessions: sessions.rows,
  });
}

const RevokeSessionSchema = z.object({
  action: z.enum(['revoke_session', 'update_admin_status']),
  sessionId: z.string().optional(),
  adminId: z.string().optional(),
  status: z.enum(['active', 'suspended', 'revoked']).optional(),
});

export async function POST(req: Request) {
  const auth = await requireAdmin('roles.manage');
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const parsed = RevokeSessionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid security action' }, { status: 400 });

  const db = getDb();
  if (parsed.data.action === 'revoke_session' && parsed.data.sessionId) {
    await db.query('UPDATE admin_sessions SET revoked_at = NOW() WHERE id = $1', [parsed.data.sessionId]);
    await writeAuditLog({
      actorType: 'admin',
      actorId: auth.admin.adminId,
      actorEmail: auth.admin.email,
      action: 'admin_session.revoked',
      targetEntity: 'admin_sessions',
      targetId: parsed.data.sessionId,
      result: 'success',
    });
  } else if (parsed.data.action === 'update_admin_status' && parsed.data.adminId && parsed.data.status) {
    if (parsed.data.adminId === auth.admin.adminId && parsed.data.status !== 'active') {
      return NextResponse.json({ error: 'Cannot suspend your own active superadmin account' }, { status: 400 });
    }
    await db.query('UPDATE admin_users SET status = $1, updated_at = NOW() WHERE id = $2', [
      parsed.data.status,
      parsed.data.adminId,
    ]);
    if (parsed.data.status === 'suspended' || parsed.data.status === 'revoked') {
      await db.query(
        'UPDATE admin_sessions SET revoked_at = NOW() WHERE admin_id = $1 AND revoked_at IS NULL',
        [parsed.data.adminId]
      );
    }
    await writeAuditLog({
      actorType: 'admin',
      actorId: auth.admin.adminId,
      actorEmail: auth.admin.email,
      action: `admin.status_${parsed.data.status}`,
      targetEntity: 'admin_users',
      targetId: parsed.data.adminId,
      result: 'success',
    });
  }

  return NextResponse.json({ ok: true });
}
