import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';

export async function GET(req: Request) {
  const auth = await requireAdmin('conversations.read');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const provider = searchParams.get('provider');
  const status = searchParams.get('status');
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const pageSize = Math.min(50, Math.max(1, Number(searchParams.get('pageSize') || 20)));
  const offset = (page - 1) * pageSize;

  const conds = ['1 = 1'];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conds.push(`(c.id::text ILIKE $${params.length} OR c.user_id::text ILIKE $${params.length} OR c.title ILIKE $${params.length})`);
  }
  if (provider && provider !== 'all') {
    params.push(provider);
    conds.push(`c.provider = $${params.length}`);
  }
  if (status && status !== 'all') {
    params.push(status);
    conds.push(`c.status = $${params.length}`);
  }

  const where = conds.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM ai_conversations c WHERE ${where}`, params);
  params.push(pageSize, offset);
  const rowsRes = await db.query(
    `SELECT c.id, c.user_id, c.guest_session_id, c.title, c.provider, c.model, c.status,
            c.flag_reason, c.total_tokens, c.message_count, c.error_message,
            c.created_at, c.last_activity_at,
            (SELECT COUNT(*)::int FROM ai_tool_executions te WHERE te.conversation_id = c.id) AS tool_call_count
     FROM ai_conversations c
     WHERE ${where}
     ORDER BY c.last_activity_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json({
    items: rowsRes.rows,
    total: Number(countRes.rows[0]?.count || 0),
    page,
    pageSize,
  });
}
