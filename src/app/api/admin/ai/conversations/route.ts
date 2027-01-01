import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const ALLOWED_SORTS = ['activity_desc', 'tokens_desc', 'messages_desc'] as const;

export async function GET(req: Request) {
  const auth = await requireAdmin('conversations.read');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const provider = searchParams.get('provider');
  const status = searchParams.get('status');
  const { page, pageSize, offset, sort } = parsePaginationParams(searchParams, {
    defaultPageSize: 20,
    maxPageSize: 100,
    allowedSorts: ALLOWED_SORTS,
    defaultSort: 'activity_desc',
  });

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

  const orderBy =
    sort === 'tokens_desc'
      ? 'c.total_tokens DESC, c.last_activity_at DESC, c.id ASC'
      : sort === 'messages_desc'
        ? 'c.message_count DESC, c.last_activity_at DESC, c.id ASC'
        : 'c.last_activity_at DESC, c.id ASC';

  const where = conds.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM ai_conversations c WHERE ${where}`, params);

  // Grouped CTE replaces per-row tool_call_count correlated subquery
  params.push(pageSize, offset);
  const rowsRes = await db.query(
    `WITH tool_stats AS (
       SELECT conversation_id, COUNT(*)::int AS tool_call_count
       FROM ai_tool_executions
       WHERE conversation_id IS NOT NULL
       GROUP BY conversation_id
     )
     SELECT c.id, c.user_id, c.guest_session_id, c.title, c.provider, c.model, c.status,
            c.flag_reason, c.total_tokens, c.message_count, c.error_message,
            c.created_at, c.last_activity_at,
            COALESCE(ts.tool_call_count, 0) AS tool_call_count
     FROM ai_conversations c
     LEFT JOIN tool_stats ts ON ts.conversation_id = c.id
     WHERE ${where}
     ORDER BY ${orderBy}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json(
    buildPaginatedResponse({
      items: rowsRes.rows,
      total: Number(countRes.rows[0]?.count || 0),
      page,
      pageSize,
    })
  );
}
