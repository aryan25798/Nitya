import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { ALL_MCP_TOOLS } from '@/lib/mcp/host';
import { writeAuditLog } from '@/lib/audit/logger';

export async function GET() {
  const auth = await requireAdmin('mcp.manage');
  if (!auth.ok) return auth.response;

  const db = getDb();
  const [servers, recentLogs, stats] = await Promise.all([
    db.query('SELECT * FROM mcp_server_registry ORDER BY domain ASC'),
    db.query('SELECT * FROM mcp_execution_logs ORDER BY created_at DESC LIMIT 40'),
    db.query(
      `SELECT server_domain,
              COUNT(*)::int AS total_calls,
              COUNT(*) FILTER (WHERE status = 'success')::int AS success_calls,
              COUNT(*) FILTER (WHERE status <> 'success')::int AS failed_calls,
              COALESCE(AVG(duration_ms), 0)::int AS avg_duration_ms
       FROM mcp_execution_logs GROUP BY server_domain`
    ),
  ]);

  return NextResponse.json({
    servers: servers.rows,
    tools: ALL_MCP_TOOLS,
    stats: stats.rows,
    recentLogs: recentLogs.rows,
  });
}

const UpdateServerSchema = z.object({
  domain: z.enum(['scripture', 'personal_library', 'panchang', 'japamala', 'puja', 'reminder']),
  isEnabled: z.boolean().optional(),
  disabledTools: z.array(z.string()).optional(),
  timeoutMs: z.number().int().min(1000).max(60000).optional(),
  rateLimitPerMin: z.number().int().min(1).max(1000).optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireAdmin('mcp.manage');
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const parsed = UpdateServerSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid MCP update' }, { status: 400 });

  const db = getDb();
  await db.query(
    `UPDATE mcp_server_registry SET
       is_enabled = COALESCE($1, is_enabled),
       disabled_tools = COALESCE($2::jsonb, disabled_tools),
       timeout_ms = COALESCE($3, timeout_ms),
       rate_limit_per_min = COALESCE($4, rate_limit_per_min),
       health_status = CASE WHEN COALESCE($1, is_enabled) = FALSE THEN 'disabled' ELSE 'healthy' END,
       updated_at = NOW()
     WHERE domain = $5`,
    [
      parsed.data.isEnabled ?? null,
      parsed.data.disabledTools ? JSON.stringify(parsed.data.disabledTools) : null,
      parsed.data.timeoutMs ?? null,
      parsed.data.rateLimitPerMin ?? null,
      parsed.data.domain,
    ]
  );

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'mcp.registry_updated',
    targetEntity: 'mcp_server_registry',
    targetId: parsed.data.domain,
    result: 'success',
    metadata: parsed.data as Record<string, unknown>,
  });

  return NextResponse.json({ ok: true });
}
