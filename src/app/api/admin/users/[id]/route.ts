import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { writeAuditLog } from '@/lib/audit/logger';
import { isValidUuid } from '@/lib/security/sanitize';

const PatchUserSchema = z.object({
  status: z.enum(['active', 'suspended', 'pending_deletion']).optional(),
  reason: z.string().max(500).optional(),
});

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin('users.read');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid user identifier' }, { status: 400 });
  const db = getDb();

  const uRes = await db.query(
    `SELECT u.id, u.email, u.status, u.email_verified, u.last_login_at, u.created_at,
            p.display_name, p.city, p.preferred_language, p.preferred_script
     FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
     WHERE u.id = $1 LIMIT 1`,
    [id]
  );
  if (!uRes.rows[0]) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const [playlists, routines, japamala, nityaEntries, sankalpas] = await Promise.all([
    db.query('SELECT id, name, collection_type, updated_at FROM playlists WHERE user_id = $1', [id]),
    db.query('SELECT id, name, schedule_type, is_active FROM routines WHERE user_id = $1', [id]),
    db.query('SELECT mantra_name, bead_count, completed_malas, session_date FROM japamala_sessions WHERE user_id = $1 ORDER BY session_date DESC LIMIT 20', [id]),
    db.query(
      `SELECT id, title, content_type, content_origin, verification_status, collection_name, updated_at
       FROM nitya_entries WHERE user_id = $1 ORDER BY display_order ASC, created_at DESC LIMIT 50`,
      [id]
    ),
    db.query(
      `SELECT id, title, target_days, status, started_date
       FROM sankalpas WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [id]
    ),
  ]);

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'user.inspect_profile',
    targetEntity: 'users',
    targetId: id,
    result: 'success',
  });

  return NextResponse.json({
    user: uRes.rows[0],
    playlists: playlists.rows,
    routines: routines.rows,
    japamalaSessions: japamala.rows,
    nityaEntries: nityaEntries.rows,
    sankalpas: sankalpas.rows,
  });
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin('users.suspend');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid user identifier' }, { status: 400 });
  const body = await req.json().catch(() => null);
  const parsed = PatchUserSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid user update' }, { status: 400 });

  const db = getDb();
  await db.query('UPDATE users SET status = COALESCE($1, status), updated_at = NOW() WHERE id = $2', [
    parsed.data.status ?? null,
    id,
  ]);
  if (parsed.data.status === 'suspended' || parsed.data.status === 'pending_deletion') {
    await db.query('UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1', [id]);
  }

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: `user.status_${parsed.data.status || 'update'}`,
    targetEntity: 'users',
    targetId: id,
    reason: parsed.data.reason ?? 'Admin account status action',
    result: 'success',
  });

  return NextResponse.json({ ok: true });
}
