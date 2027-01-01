import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getAdminSession, type AuthenticatedAdmin } from './session';
import { writeAuditLog } from '@/lib/audit/logger';

export const ALL_PERMISSIONS = [
  // Users
  { code: 'users.read', category: 'users', description: 'View user profiles and account metadata' },
  { code: 'users.update', category: 'users', description: 'Update user profiles and metadata' },
  { code: 'users.suspend', category: 'users', description: 'Suspend or reactivate user accounts' },
  { code: 'users.delete', category: 'users', description: 'Initiate user deletion workflows' },
  { code: 'users.export', category: 'users', description: 'Export user data according to policy' },
  // Scriptures & Content
  { code: 'scriptures.read', category: 'scriptures', description: 'View all scriptures including drafts' },
  { code: 'scriptures.create', category: 'scriptures', description: 'Create new scriptures and verses' },
  { code: 'scriptures.update', category: 'scriptures', description: 'Edit scriptures, translations, and transliterations' },
  { code: 'scriptures.publish', category: 'scriptures', description: 'Verify, publish, unpublish, or archive scriptures' },
  { code: 'scriptures.delete', category: 'scriptures', description: 'Delete scriptures permanently' },
  // Spiritual Features
  { code: 'playlists.read', category: 'playlists', description: 'View playlists and routines' },
  { code: 'playlists.update', category: 'playlists', description: 'Create, update, or remove playlists and routines' },
  { code: 'panchang.manage', category: 'content', description: 'Manage Panchang overrides and festivals' },
  { code: 'pujas.manage', category: 'content', description: 'Manage Puja guides, samagri, and ritual steps' },
  { code: 'reminders.manage', category: 'content', description: 'Inspect and cancel reminders' },
  // AI & MCP
  { code: 'conversations.read', category: 'ai', description: 'Inspect AI conversations with logged justification' },
  { code: 'conversations.export', category: 'ai', description: 'Export authorized AI conversation records' },
  { code: 'ai.configure', category: 'ai', description: 'Configure AI providers, models, and limits' },
  { code: 'mcp.manage', category: 'ai', description: 'Manage MCP server registry and tool permissions' },
  // Bulk Operations
  { code: 'bulk.execute', category: 'bulk', description: 'Run bulk updates, imports, and exports' },
  { code: 'bulk.delete', category: 'bulk', description: 'Execute destructive bulk deletes' },
  // Security & Audit
  { code: 'audit.read', category: 'security', description: 'Read immutable audit logs and security events' },
  { code: 'roles.manage', category: 'security', description: 'Manage admin accounts, roles, permissions, and sessions' },
  { code: 'settings.manage', category: 'settings', description: 'Update platform settings and retention policies' },
] as const;

export type PermissionCode = (typeof ALL_PERMISSIONS)[number]['code'];

export const ROLE_PERMISSION_MAP: Record<string, PermissionCode[]> = {
  superadmin: ALL_PERMISSIONS.map((p) => p.code),
  content_admin: [
    'scriptures.read',
    'scriptures.create',
    'scriptures.update',
    'scriptures.publish',
    'playlists.read',
    'playlists.update',
    'panchang.manage',
    'pujas.manage',
    'bulk.execute',
  ],
  user_support_admin: [
    'users.read',
    'users.update',
    'users.suspend',
    'playlists.read',
    'reminders.manage',
    'scriptures.read',
  ],
  ai_ops_admin: [
    'conversations.read',
    'ai.configure',
    'mcp.manage',
    'audit.read',
    'scriptures.read',
  ],
  read_only_auditor: [
    'users.read',
    'scriptures.read',
    'playlists.read',
    'audit.read',
  ],
};

export function hasPermission(admin: AuthenticatedAdmin, permission: PermissionCode): boolean {
  return admin.permissions.includes(permission);
}

export async function checkAdminPermissionLive(adminId: string, permission: PermissionCode): Promise<boolean> {
  const db = getDb();
  const res = await db.query<{ ok: number }>(
    `SELECT 1 AS ok
     FROM admin_users a
     JOIN admin_role_permissions rp ON rp.role_id = a.role_id
     JOIN admin_permissions p ON p.id = rp.permission_id
     WHERE a.id = $1 AND a.status = 'active' AND p.code = $2
     LIMIT 1`,
    [adminId, permission]
  );
  return res.rows.length > 0;
}

export async function requireAdmin(
  permission?: PermissionCode
): Promise<{ ok: true; admin: AuthenticatedAdmin } | { ok: false; response: NextResponse }> {
  const admin = await getAdminSession();
  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Administrator authentication required' }, { status: 401 }),
    };
  }
  if (admin.mfaEnabled && !admin.mfaVerified) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'MFA verification required' }, { status: 401 }),
    };
  }
  if (permission && !hasPermission(admin, permission)) {
    await writeAuditLog({
      actorType: 'admin',
      actorId: admin.adminId,
      actorEmail: admin.email,
      action: 'rbac.permission_denied',
      targetEntity: 'permission',
      targetId: permission,
      result: 'denied',
      reason: `Missing required permission: ${permission}`,
    });
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Forbidden: missing permission '${permission}'` },
        { status: 403 }
      ),
    };
  }
  return { ok: true, admin };
}
