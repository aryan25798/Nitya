import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { resolveAIProviders } from '@/lib/ai/router';

declare global {
  // eslint-disable-next-line no-var
  var __nityadhamDashCache: Map<string, { expiresAt: number; payload: unknown }> | undefined;
}

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const range = searchParams.get('range') || '30d';
  const fresh = searchParams.get('fresh') === '1';

  if (!globalThis.__nityadhamDashCache) globalThis.__nityadhamDashCache = new Map();
  const cached = globalThis.__nityadhamDashCache.get(range);
  if (!fresh && cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(cached.payload);
  }
  const days = range === '7d' ? 7 : range === '90d' ? 90 : range === 'all' ? 3650 : 30;
  const sinceIso = new Date(Date.now() - days * 86400_000).toISOString();

  const db = getDb();
  const stats = await db.query<{
    total_users: string;
    active_users: string;
    new_users: string;
    total_scriptures: string;
    published_scriptures: string;
    pending_reviews: string;
    total_playlists: string;
    total_routines: string;
    total_conversations: string;
    ai_requests: string;
    ai_tokens: string;
    mcp_calls: string;
    mcp_errors: string;
    pending_bulk_jobs: string;
    audit_errors: string;
    total_japamala_malas: string;
  }>(
    `SELECT
       (SELECT COUNT(*)::text FROM users) AS total_users,
       (SELECT COUNT(*)::text FROM users WHERE status = 'active') AS active_users,
       (SELECT COUNT(*)::text FROM users WHERE created_at >= $1) AS new_users,
       (SELECT COUNT(*)::text FROM scriptures) AS total_scriptures,
       (SELECT COUNT(*)::text FROM scriptures WHERE publication_status = 'published') AS published_scriptures,
       (SELECT COUNT(*)::text FROM scriptures WHERE verification_status = 'pending_review') AS pending_reviews,
       (SELECT COUNT(*)::text FROM playlists) AS total_playlists,
       (SELECT COUNT(*)::text FROM routines) AS total_routines,
       (SELECT COUNT(*)::text FROM ai_conversations WHERE created_at >= $1) AS total_conversations,
       (SELECT COUNT(*)::text FROM ai_messages WHERE role = 'assistant' AND created_at >= $1) AS ai_requests,
       (SELECT COALESCE(SUM(total_tokens), 0)::text FROM ai_conversations WHERE created_at >= $1) AS ai_tokens,
       (SELECT COUNT(*)::text FROM mcp_execution_logs WHERE created_at >= $1) AS mcp_calls,
       (SELECT COUNT(*)::text FROM mcp_execution_logs WHERE status IN ('error', 'timeout', 'denied') AND created_at >= $1) AS mcp_errors,
       (SELECT COUNT(*)::text FROM bulk_jobs WHERE status IN ('pending', 'running', 'awaiting_approval', 'paused')) AS pending_bulk_jobs,
       (SELECT COUNT(*)::text FROM audit_logs WHERE result IN ('failure', 'denied') AND created_at >= $1) AS audit_errors,
       (SELECT COALESCE(SUM(completed_malas), 0)::text FROM japamala_sessions) AS total_japamala_malas`,
    [sinceIso]
  );

  const recentAudit = await db.query(
    `SELECT id, actor_email, action, target_entity, target_id, result, created_at
     FROM audit_logs ORDER BY created_at DESC LIMIT 10`
  );

  const ai = await resolveAIProviders();

  const payload = {
    range,
    metrics: stats.rows[0],
    health: {
      database: db.driver,
      status: 'healthy',
      aiActiveProvider: ai.activeName,
      aiFallbackEnabled: ai.fallbackEnabled,
    },
    recentActivity: recentAudit.rows,
    generatedAt: new Date().toISOString(),
  };

  globalThis.__nityadhamDashCache.set(range, { expiresAt: Date.now() + 60_000, payload });
  return NextResponse.json(payload);
}
