import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { writeAuditLog } from '@/lib/audit/logger';

export async function GET() {
  const auth = await requireAdmin('playlists.read');
  if (!auth.ok) return auth.response;
  const db = getDb();
  const [playlists, routines, brokenRefs] = await Promise.all([
    db.query(
      `SELECT p.id, p.name, p.collection_type, p.user_id, u.email AS user_email, p.updated_at,
              (SELECT COUNT(*)::int FROM playlist_items pi WHERE pi.playlist_id = p.id) AS item_count
       FROM playlists p LEFT JOIN users u ON u.id = p.user_id
       ORDER BY p.updated_at DESC LIMIT 50`
    ),
    db.query(
      `SELECT r.id, r.name, r.schedule_type, r.is_active, r.user_id, u.email AS user_email, r.updated_at,
              (SELECT COUNT(*)::int FROM routine_steps rs WHERE rs.routine_id = r.id) AS step_count
       FROM routines r LEFT JOIN users u ON u.id = r.user_id
       ORDER BY r.updated_at DESC LIMIT 50`
    ),
    db.query(
      `SELECT pi.id, pi.playlist_id, pi.scripture_slug, pi.title_snapshot
       FROM playlist_items pi WHERE pi.scripture_id IS NULL LIMIT 25`
    ),
  ]);
  return NextResponse.json({
    playlists: playlists.rows,
    routines: routines.rows,
    brokenReferences: brokenRefs.rows,
  });
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin('playlists.update');
  if (!auth.ok) return auth.response;
  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type');
  const id = searchParams.get('id');
  if (!id || !type) return NextResponse.json({ error: 'type and id required' }, { status: 400 });
  const db = getDb();
  if (type === 'playlist') {
    await db.query('DELETE FROM playlists WHERE id = $1', [id]);
  } else if (type === 'routine') {
    await db.query('DELETE FROM routines WHERE id = $1', [id]);
  }
  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: `${type}.admin_delete`,
    targetEntity: type === 'playlist' ? 'playlists' : 'routines',
    targetId: id,
    result: 'success',
  });
  return NextResponse.json({ ok: true });
}
