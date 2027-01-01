import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';

export async function GET(req: Request) {
  const auth = await requireAdmin('audit.read');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const result = searchParams.get('result');
  const entity = searchParams.get('entity');
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get('pageSize') || 30)));
  const offset = (page - 1) * pageSize;

  const conds = ['1 = 1'];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conds.push(`(action ILIKE $${params.length} OR actor_email ILIKE $${params.length} OR target_id ILIKE $${params.length} OR reason ILIKE $${params.length})`);
  }
  if (result && result !== 'all') {
    params.push(result);
    conds.push(`result = $${params.length}`);
  }
  if (entity && entity !== 'all') {
    params.push(entity);
    conds.push(`target_entity = $${params.length}`);
  }

  const where = conds.join(' AND ');
  const db = getDb();
  const countRes = await db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM audit_logs WHERE ${where}`, params);
  params.push(pageSize, offset);
  const rowsRes = await db.query(
    `SELECT * FROM audit_logs WHERE ${where} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json({
    items: rowsRes.rows,
    total: Number(countRes.rows[0]?.count || 0),
    page,
    pageSize,
  });
}
