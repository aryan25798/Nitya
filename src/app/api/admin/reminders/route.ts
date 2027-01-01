import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { writeAuditLog } from '@/lib/audit/logger';

export async function GET() {
  const auth = await requireAdmin('reminders.manage');
  if (!auth.ok) return auth.response;
  const db = getDb();
  const res = await db.query(
    `SELECT r.id, r.user_id, u.email AS user_email, r.title, r.scripture_slug,
            r.time_of_day, r.timezone, r.status, r.last_delivery_status,
            r.last_delivery_error, r.updated_at
     FROM reminders r LEFT JOIN users u ON u.id = r.user_id
     ORDER BY r.updated_at DESC LIMIT 100`
  );
  return NextResponse.json({ items: res.rows });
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
