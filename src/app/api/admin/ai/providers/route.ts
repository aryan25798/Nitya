import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { resolveAIProviders } from '@/lib/ai/router';
import { OpenAIProvider } from '@/lib/ai/providers/openai';
import { GeminiProvider } from '@/lib/ai/providers/gemini';
import { writeAuditLog } from '@/lib/audit/logger';

export async function GET() {
  const auth = await requireAdmin('ai.configure');
  if (!auth.ok) return auth.response;

  const resolved = await resolveAIProviders();
  const [openaiHealth, geminiHealth] = await Promise.all([
    new OpenAIProvider({ model: resolved.openaiModel }).healthCheck(),
    new GeminiProvider({ model: resolved.geminiModel }).healthCheck(),
  ]);

  const db = getDb();
  const usageRes = await db.query(
    `SELECT provider, model, COUNT(*)::int AS request_count,
            COALESCE(SUM(prompt_tokens),0)::int AS prompt_tokens,
            COALESCE(SUM(completion_tokens),0)::int AS completion_tokens,
            COALESCE(AVG(latency_ms),0)::int AS avg_latency_ms
     FROM ai_messages WHERE role = 'assistant'
     GROUP BY provider, model`
  );

  // NEVER expose API keys!
  return NextResponse.json({
    activeProvider: resolved.activeName,
    fallbackEnabled: resolved.fallbackEnabled,
    providers: [
      { ...openaiHealth, keyConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()) },
      { ...geminiHealth, keyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) },
    ],
    usageByProvider: usageRes.rows,
  });
}

const ALLOWED_OPENAI_MODELS = ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1', 'o4-mini'] as const;
const ALLOWED_GEMINI_MODELS = ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-2.5-pro'] as const;

const ConfigSchema = z.object({
  activeProvider: z.enum(['openai', 'gemini', 'none']),
  openaiModel: z.enum(ALLOWED_OPENAI_MODELS).optional(),
  geminiModel: z.enum(ALLOWED_GEMINI_MODELS).optional(),
  fallbackEnabled: z.boolean().optional(),
  dailyRequestLimit: z.number().int().min(1).max(10000).optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireAdmin('ai.configure');
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const parsed = ConfigSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid AI configuration' }, { status: 400 });

  const db = getDb();
  const updates: Array<[string, unknown, string]> = [
    ['ai.active_provider', parsed.data.activeProvider, 'ai'],
  ];
  if (parsed.data.openaiModel) updates.push(['ai.openai_model', parsed.data.openaiModel, 'ai']);
  if (parsed.data.geminiModel) updates.push(['ai.gemini_model', parsed.data.geminiModel, 'ai']);
  if (parsed.data.fallbackEnabled !== undefined) updates.push(['ai.fallback_enabled', parsed.data.fallbackEnabled, 'ai']);
  if (parsed.data.dailyRequestLimit !== undefined) updates.push(['ai.daily_request_limit', parsed.data.dailyRequestLimit, 'limits']);

  for (const [key, value, cat] of updates) {
    await db.query(
      `INSERT INTO platform_settings (key, value, category, updated_by_admin_id, updated_at)
       VALUES ($1, $2::jsonb, $3, $4, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by_admin_id = EXCLUDED.updated_by_admin_id, updated_at = NOW()`,
      [key, JSON.stringify(value), cat, auth.admin.adminId]
    );
  }

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'ai.configuration_updated',
    targetEntity: 'platform_settings',
    result: 'success',
    metadata: parsed.data as Record<string, unknown>,
  });

  return NextResponse.json({ ok: true });
}
