import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { writeAuditLog } from '@/lib/audit/logger';
import { isValidUuid } from '@/lib/security/sanitize';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin('conversations.read');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid conversation identifier' }, { status: 400 });
  const { searchParams } = new URL(req.url);
  const reason = searchParams.get('reason')?.trim();

  if (!reason || reason.length < 5) {
    return NextResponse.json(
      { error: 'An explicit justification reason (min 5 characters) is required for privileged conversation inspection.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const convRes = await db.query('SELECT * FROM ai_conversations WHERE id = $1 LIMIT 1', [id]);
  if (!convRes.rows[0]) {
    return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  }

  const [messages, toolExecs] = await Promise.all([
    db.query('SELECT id, role, content, provider, model, prompt_tokens, completion_tokens, latency_ms, created_at FROM ai_messages WHERE conversation_id = $1 ORDER BY created_at ASC', [id]),
    db.query('SELECT id, mcp_server, tool_name, arguments, result_summary, status, duration_ms, error_message, created_at FROM ai_tool_executions WHERE conversation_id = $1 ORDER BY created_at ASC', [id]),
  ]);

  // Immutable privileged access audit log
  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'conversation.inspect_privileged',
    targetEntity: 'ai_conversations',
    targetId: id,
    reason,
    result: 'success',
  });

  return NextResponse.json({
    conversation: convRes.rows[0],
    messages: messages.rows,
    toolExecutions: toolExecs.rows,
  });
}

const FlagSchema = z.object({
  status: z.enum(['active', 'flagged', 'archived']),
  flagReason: z.string().max(400).optional(),
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin('conversations.read');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid conversation identifier' }, { status: 400 });
  const body = await req.json().catch(() => null);
  const parsed = FlagSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid flag payload' }, { status: 400 });

  const db = getDb();
  await db.query(
    'UPDATE ai_conversations SET status = $1, flag_reason = $2 WHERE id = $3',
    [parsed.data.status, parsed.data.flagReason ?? null, id]
  );

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: `conversation.status_${parsed.data.status}`,
    targetEntity: 'ai_conversations',
    targetId: id,
    reason: parsed.data.flagReason ?? 'Safety/retention status update',
    result: 'success',
  });

  return NextResponse.json({ ok: true });
}
