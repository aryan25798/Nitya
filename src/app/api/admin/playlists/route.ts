import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { writeAuditLog } from '@/lib/audit/logger';
import { parsePaginationParams } from '@/lib/db/pagination';

export async function GET(req: Request) {
  const auth = await requireAdmin('playlists.read');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const { page, pageSize, offset } = parsePaginationParams(searchParams, {
    defaultPageSize: 20,
    maxPageSize: 100,
  });

  const db = getDb();
  const pParams: unknown[] = [];
  const rParams: unknown[] = [];
  let pWhere = '1 = 1';
  let rWhere = '1 = 1';

  if (q) {
    pParams.push(`%${q}%`);
    pWhere = `(p.name ILIKE $1 OR u.email ILIKE $1)`;
    rParams.push(`%${q}%`);
    rWhere = `(r.name ILIKE $1 OR u.email ILIKE $1)`;
  }

  const [pCount, rCount, brokenRefs] = await Promise.all([
    db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM playlists p LEFT JOIN users u ON u.id = p.user_id WHERE ${pWhere}`,
      pParams
    ),
    db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM routines r LEFT JOIN users u ON u.id = r.user_id WHERE ${rWhere}`,
      rParams
    ),
    db.query(
      `SELECT pi.id, pi.playlist_id, pi.scripture_slug, pi.title_snapshot
       FROM playlist_items pi WHERE pi.scripture_id IS NULL LIMIT 25`
    ),
  ]);

  const pRowsParams = [...pParams, pageSize, offset];
  const rRowsParams = [...rParams, pageSize, offset];

  const [playlists, routines] = await Promise.all([
    db.query(
      `WITH item_stats AS (
         SELECT playlist_id, COUNT(*)::int AS item_count FROM playlist_items GROUP BY playlist_id
       )
       SELECT p.id, p.name, p.collection_type, p.user_id, u.email AS user_email, p.updated_at,
              COALESCE(it.item_count, 0) AS item_count
       FROM playlists p
       LEFT JOIN users u ON u.id = p.user_id
       LEFT JOIN item_stats it ON it.playlist_id = p.id
       WHERE ${pWhere}
       ORDER BY p.updated_at DESC, p.id ASC
       LIMIT $${pRowsParams.length - 1} OFFSET $${pRowsParams.length}`,
      pRowsParams
    ),
    db.query(
      `WITH step_stats AS (
         SELECT routine_id, COUNT(*)::int AS step_count FROM routine_steps GROUP BY routine_id
       )
       SELECT r.id, r.name, r.schedule_type, r.is_active, r.user_id, u.email AS user_email, r.updated_at,
              COALESCE(st.step_count, 0) AS step_count
       FROM routines r
       LEFT JOIN users u ON u.id = r.user_id
       LEFT JOIN step_stats st ON st.routine_id = r.id
       WHERE ${rWhere}
       ORDER BY r.updated_at DESC, r.id ASC
       LIMIT $${rRowsParams.length - 1} OFFSET $${rRowsParams.length}`,
      rRowsParams
    ),
  ]);

  const totalPlaylists = Number(pCount.rows[0]?.count || 0);
  const totalRoutines = Number(rCount.rows[0]?.count || 0);

  return NextResponse.json({
    playlists: playlists.rows,
    routines: routines.rows,
    totalPlaylists,
    totalRoutines,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(Math.max(totalPlaylists, totalRoutines) / pageSize)),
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
