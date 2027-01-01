import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { isValidUuid } from '@/lib/security/sanitize';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid conversation identifier' }, { status: 400 });
  const db = getDb();
  const conv = await db.query(
    'SELECT id, title, provider, model, status, total_tokens, last_activity_at FROM ai_conversations WHERE id = $1 AND user_id = $2 LIMIT 1',
    [id, user.userId]
  );
  if (!conv.rows[0]) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  const msgs = await db.query(
    'SELECT id, role, content, provider, model, created_at FROM ai_messages WHERE conversation_id = $1 ORDER BY created_at ASC',
    [id]
  );
  const tools = await db.query(
    'SELECT mcp_server, tool_name, status, duration_ms, result_summary, created_at FROM ai_tool_executions WHERE conversation_id = $1 ORDER BY created_at ASC',
    [id]
  );
  return NextResponse.json({ conversation: conv.rows[0], messages: msgs.rows, toolExecutions: tools.rows });
}
