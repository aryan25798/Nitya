import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { writeAuditLog } from '@/lib/audit/logger';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

export async function GET(req: Request) {
  const auth = await requireAdmin('reminders.manage');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const status = searchParams.get('status')?.trim();
  const { page, pageSize, offset } = parsePaginationParams(searchParams, {
    defaultPageSize: 20,
    maxPageSize: 100,
  });

  const conds = ['1 = 1'];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    conds.push(`(r.title ILIKE $${idx} OR u.email ILIKE $${idx})`);
  }
  if (status && status !== 'all') {
    params.push(status);
    conds.push(`r.status = $${params.length}`);
  }

  const where = conds.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM reminders r LEFT JOIN users u ON u.id = r.user_id WHERE ${where}`,
    params
  );

  params.push(pageSize, offset);
  const res = await db.query(
    `SELECT r.id, r.user_id, u.email AS user_email, r.title, r.scripture_slug,
            r.time_of_day, r.timezone, r.status, r.last_delivery_status,
            r.last_delivery_error, r.updated_at
     FROM reminders r LEFT JOIN users u ON u.id = r.user_id
     WHERE ${where}
     ORDER BY r.updated_at DESC, r.id ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json(
    buildPaginatedResponse({
      items: res.rows,
      total: Number(countRes.rows[0]?.count || 0),
      page,
      pageSize,
    })
  );
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin('reminders.manage');
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
  const db = getDb();
  await db.query(`UPDATE reminders SET status = 'cancelled', updated_at = NOW() WHERE id = $1`, [id]);
  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'reminder.admin_cancel',
    targetEntity: 'reminders',
    targetId: id,
    result: 'success',
  });
  return NextResponse.json({ ok: true });
}
