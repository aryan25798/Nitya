import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { getDb } from '@/lib/db/client';
import { newId } from '@/lib/security/password';
import { checkRateLimitAsync } from '@/lib/security/rate-limit';
import { getMcpServerConfig } from './registry';
import type { ActorContext, McpDomain, McpToolMetadata } from './types';
import { createScriptureMcpServer, SCRIPTURE_TOOLS_META } from './servers/scripture';
import { createPersonalLibraryMcpServer, PERSONAL_LIBRARY_TOOLS_META } from './servers/personal-library';
import { createPanchangMcpServer, PANCHANG_TOOLS_META } from './servers/panchang';
import { createJapamalaMcpServer, JAPAMALA_TOOLS_META } from './servers/japamala';
import { createPujaMcpServer, PUJA_TOOLS_META } from './servers/puja';
import { createReminderMcpServer, REMINDER_TOOLS_META } from './servers/reminder';
import type { AIToolDefinition } from '@/lib/ai/types';

export const ALL_MCP_TOOLS: McpToolMetadata[] = [
  ...SCRIPTURE_TOOLS_META,
  ...PERSONAL_LIBRARY_TOOLS_META,
  ...PANCHANG_TOOLS_META,
  ...JAPAMALA_TOOLS_META,
  ...PUJA_TOOLS_META,
  ...REMINDER_TOOLS_META,
];

const TOOL_BY_NAME = new Map<string, McpToolMetadata>(ALL_MCP_TOOLS.map((t) => [t.name, t]));

export function getToolsMetaByDomain(domain: McpDomain): McpToolMetadata[] {
  return ALL_MCP_TOOLS.filter((t) => t.domain === domain);
}

export async function getEnabledToolDefinitions(actor: ActorContext): Promise<AIToolDefinition[]> {
  const db = getDb();
  const regRes = await db.query<{ domain: McpDomain; is_enabled: boolean; disabled_tools: string[] }>(
    'SELECT domain, is_enabled, disabled_tools FROM mcp_server_registry'
  );
  const regMap = new Map(regRes.rows.map((r) => [r.domain, r]));

  return ALL_MCP_TOOLS.filter((t) => {
    const reg = regMap.get(t.domain);
    if (reg && !reg.is_enabled) return false;
    if (reg && Array.isArray(reg.disabled_tools) && reg.disabled_tools.includes(t.name)) return false;
    if (t.requiresAuth && !actor.userId) return false;
    return true;
  }).map((t) => ({
    name: t.name,
    description: t.description,
    parameters: t.jsonSchema,
  }));
}

/**
 * Dynamically subsets MCP tool schemas per turn based on the user's message
 * and current UI page context so we avoid sending all 37 JSON schemas every turn
 * (~40–65% fewer prompt tokens on focused queries while preserving broad-intent coverage).
 */
export async function selectToolDefinitionsForTurn(
  actor: ActorContext,
  options: { message: string; page?: string }
): Promise<AIToolDefinition[]> {
  const all = await getEnabledToolDefinitions(actor);
  const q = options.message.toLowerCase();
  const domains = new Set<McpDomain>(['scripture', 'personal_library']);

  // Broad routine / planning queries receive all enabled domains
  const isBroad =
    /\b(routine|schedule|plan|daily|morning|evening|sadhana|everything|help|guide)\b/i.test(q) ||
    /(दैनिक|नियम|साधना|दिनचर्या|योजना|नित्य)/.test(options.message);

  if (isBroad) return all;

  if (
    options.page === 'panchang' ||
    options.page === 'festivals' ||
    /\b(panchang|tithi|nakshatra|yoga|karana|rahu|abhijit|muhurat|ekadashi|festival|vrat|diwali|shivratri|navratri|purnima|amavasya|sunrise|sunset)\b/i.test(q) ||
    /(पंचांग|पञ्चाङ्ग|तिथि|नक्षत्र|मुहूर्त|राहुकाल|एकादशी|पर्व|व्रत|दीपावली|शिवरात्रि|नवरात्रि)/.test(options.message)
  ) {
    domains.add('panchang');
  }

  if (
    options.page === 'puja' ||
    /\b(puja|pooja|vidhi|samagri|aarti|ritual|havan|rudrabhishek|satyanarayan|offering)\b/i.test(q) ||
    /(पूजा|विधि|सामग्री|आरती|हवन|रुद्राभिषेक|सत्यनारायण)/.test(options.message)
  ) {
    domains.add('puja');
  }

  if (
    options.page === 'japamala' ||
    /\b(japa|japamala|mala|bead|chant|count|108|goal|streak)\b/i.test(q) ||
    /(जप|जपमाला|माला|मनका|संकल्प)/.test(options.message)
  ) {
    domains.add('japamala');
  }

  if (
    options.page === 'settings' ||
    /\b(remind|reminder|alarm|notify|notification|alert|time)\b/i.test(q) ||
    /(रिमाइंडर|अलार्म|सूचना|समय|स्मरण)/.test(options.message)
  ) {
    domains.add('reminder');
  }

  return all.filter((def) => {
    const meta = TOOL_BY_NAME.get(def.name);
    return meta ? domains.has(meta.domain) : true;
  });
}

function buildDomainServer(domain: McpDomain, actor: ActorContext): McpServer {
  switch (domain) {
    case 'scripture':
      return createScriptureMcpServer();
    case 'personal_library':
      return createPersonalLibraryMcpServer(actor);
    case 'panchang':
      return createPanchangMcpServer();
    case 'japamala':
      return createJapamalaMcpServer(actor);
    case 'puja':
      return createPujaMcpServer();
    case 'reminder':
      return createReminderMcpServer(actor);
  }
}

export interface McpExecutionResult {
  ok: boolean;
  toolName: string;
  domain: McpDomain;
  data?: unknown;
  error?: string;
  status: 'success' | 'denied' | 'validation_error' | 'timeout' | 'error';
  durationMs: number;
}

export async function executeMcpTool(input: {
  toolName: string;
  arguments: Record<string, unknown>;
  actor: ActorContext;
  idempotencyKey?: string;
}): Promise<McpExecutionResult> {
  const startedAt = Date.now();
  const meta = TOOL_BY_NAME.get(input.toolName);
  const db = getDb();

  const logExec = async (domain: McpDomain, status: McpExecutionResult['status'], errorMessage?: string) => {
    const durationMs = Date.now() - startedAt;
    await db.query(
      `INSERT INTO mcp_execution_logs (
        id, server_domain, tool_name, actor_type, actor_id, correlation_id,
        idempotency_key, status, duration_ms, error_message
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        newId(),
        domain,
        input.toolName,
        input.actor.actorType,
        input.actor.userId ?? input.actor.adminId ?? null,
        input.actor.correlationId,
        input.idempotencyKey ?? null,
        status,
        durationMs,
        errorMessage ?? null,
      ]
    ).catch(() => undefined);
    return durationMs;
  };

  if (!meta) {
    const durationMs = await logExec('scripture', 'validation_error', `Unknown tool: ${input.toolName}`);
    return {
      ok: false,
      toolName: input.toolName,
      domain: 'scripture',
      status: 'validation_error',
      error: `Unknown MCP tool '${input.toolName}'`,
      durationMs,
    };
  }

  // Server & tool enablement check from DB registry
  const cfg = await getMcpServerConfig(meta.domain);
  if (!cfg.is_enabled || cfg.disabled_tools.includes(meta.name)) {
    const durationMs = await logExec(meta.domain, 'denied', 'Tool or domain is disabled by administrator');
    return {
      ok: false,
      toolName: meta.name,
      domain: meta.domain,
      status: 'denied',
      error: `Tool '${meta.name}' is currently disabled`,
      durationMs,
    };
  }

  // Strict authentication check: NO anonymous or guest MCP tool execution
  if (!input.actor.userId && !input.actor.adminId) {
    const durationMs = await logExec(meta.domain, 'denied', 'Authenticated user session required');
    return {
      ok: false,
      toolName: meta.name,
      domain: meta.domain,
      status: 'denied',
      error: `Authentication required to execute '${meta.name}'`,
      durationMs,
    };
  }

  if (meta.requiresAuth && !input.actor.userId) {
    const durationMs = await logExec(meta.domain, 'denied', 'Authentication required');
    return {
      ok: false,
      toolName: meta.name,
      domain: meta.domain,
      status: 'denied',
      error: `Please sign in to use '${meta.name}'`,
      durationMs,
    };
  }

  // Rate limit check per domain + actor
  const rlKey = `mcp:${meta.domain}:${input.actor.userId || input.actor.adminId}`;
  const rl = await checkRateLimitAsync(rlKey, cfg.rate_limit_per_min || 60, 60_000);
  if (!rl.allowed) {
    const durationMs = await logExec(meta.domain, 'denied', 'Rate limit exceeded');
    return {
      ok: false,
      toolName: meta.name,
      domain: meta.domain,
      status: 'denied',
      error: 'Rate limit exceeded for MCP tool',
      durationMs,
    };
  }

  // Idempotency deduplication for mutating tools
  if (meta.isMutating && input.idempotencyKey) {
    const dup = await db.query<{ result_summary: unknown }>(
      `SELECT result_summary FROM ai_tool_executions WHERE idempotency_key = $1 AND status = 'success' LIMIT 1`,
      [input.idempotencyKey]
    );
    if (dup.rows[0]) {
      return {
        ok: true,
        toolName: meta.name,
        domain: meta.domain,
        status: 'success',
        data: dup.rows[0].result_summary,
        durationMs: Date.now() - startedAt,
      };
    }
  }

  // Execute via genuine @modelcontextprotocol/sdk InMemoryTransport
  const server = buildDomainServer(meta.domain, input.actor);
  const client = new Client({ name: 'nityadham-host', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  try {
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    const callPromise = client.callTool({
      name: meta.name,
      arguments: input.arguments,
    });

    const timeoutMs =
      meta.name === 'fetch_external_scripture_content'
        ? Math.max(cfg.timeout_ms || 10000, 18000)
        : cfg.timeout_ms || 10000;
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('MCP_TOOL_TIMEOUT')), timeoutMs)
    );

    const response = (await Promise.race([callPromise, timeoutPromise])) as {
      content?: Array<{ type: string; text?: string }>;
      isError?: boolean;
    };

    const rawText = response.content?.find((c) => c.type === 'text')?.text ?? '{}';
    let parsed: unknown = rawText;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = rawText;
    }

    if (response.isError) {
      const errMsg = typeof parsed === 'string' ? parsed : JSON.stringify(parsed);
      const durationMs = await logExec(meta.domain, 'error', errMsg);
      return { ok: false, toolName: meta.name, domain: meta.domain, status: 'error', error: errMsg, durationMs };
    }

    const durationMs = await logExec(meta.domain, 'success');
    return { ok: true, toolName: meta.name, domain: meta.domain, status: 'success', data: parsed, durationMs };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'MCP execution failed';
    const status = msg === 'MCP_TOOL_TIMEOUT' ? 'timeout' : 'error';
    const durationMs = await logExec(meta.domain, status, msg);
    return { ok: false, toolName: meta.name, domain: meta.domain, status, error: msg, durationMs };
  } finally {
    await Promise.allSettled([client.close(), server.close()]);
  }
}
