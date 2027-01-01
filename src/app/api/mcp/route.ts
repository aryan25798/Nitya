import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';
import { ALL_MCP_TOOLS, executeMcpTool } from '@/lib/mcp/host';
import { checkRateLimitAsync, getClientIp } from '@/lib/security/rate-limit';
import { sanitizeGuestSessionId } from '@/lib/security/sanitize';

const RpcSchema = z.object({
  jsonrpc: z.literal('2.0').default('2.0'),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.enum(['tools/list', 'tools/call']),
  params: z
    .object({
      name: z.string().optional(),
      arguments: z.record(z.string(), z.unknown()).optional(),
      idempotencyKey: z.string().optional(),
    })
    .optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`mcp:http:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32002, message: 'Rate limit exceeded' } },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = RpcSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid JSON-RPC request' } },
      { status: 400 }
    );
  }

  const user = await getUserSession();
  const actor = {
    actorType: (user ? 'user' : 'guest') as 'user' | 'guest',
    userId: user?.userId,
    guestSessionId: sanitizeGuestSessionId(req.headers.get('x-guest-session-id'), `guest_${ip}`),
    correlationId: newId(),
  };

  if (parsed.data.method === 'tools/list') {
    return NextResponse.json({
      jsonrpc: '2.0',
      id: parsed.data.id ?? null,
      result: {
        tools: ALL_MCP_TOOLS.map((t) => ({
          name: t.name,
          description: t.description,
          domain: t.domain,
          requiresAuth: t.requiresAuth,
          isMutating: t.isMutating,
          inputSchema: t.jsonSchema,
        })),
      },
    });
  }

  const toolName = parsed.data.params?.name;
  if (!toolName) {
    return NextResponse.json(
      { jsonrpc: '2.0', id: parsed.data.id ?? null, error: { code: -32602, message: 'params.name is required' } },
      { status: 400 }
    );
  }

  const result = await executeMcpTool({
    toolName,
    arguments: parsed.data.params?.arguments ?? {},
    actor,
    idempotencyKey: parsed.data.params?.idempotencyKey,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: parsed.data.id ?? null,
        error: {
          code: result.status === 'denied' ? -32001 : -32000,
          message: result.error || 'Tool execution failed',
          data: { status: result.status, domain: result.domain, durationMs: result.durationMs },
        },
      },
      { status: result.status === 'denied' ? 403 : 400 }
    );
  }

  return NextResponse.json({
    jsonrpc: '2.0',
    id: parsed.data.id ?? null,
    result: {
      content: [{ type: 'text', text: JSON.stringify(result.data) }],
      domain: result.domain,
      durationMs: result.durationMs,
    },
  });
}
