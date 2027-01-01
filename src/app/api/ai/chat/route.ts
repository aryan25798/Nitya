import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';
import { checkRateLimitAsync, getClientIp } from '@/lib/security/rate-limit';
import { ConversationAccessError, DailyQuotaError, runCompanionTurn } from '@/lib/ai/orchestrator';
import { sanitizeGuestSessionId } from '@/lib/security/sanitize';

const ChatSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().min(1).max(2000),
  contextScriptureSlug: z.string().optional(),
  contextVerseNumber: z.number().int().optional(),
  stream: z.boolean().optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`ai:chat:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded. Please pause briefly.' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = ChatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid chat message', details: parsed.error.flatten() }, { status: 400 });
  }

  const user = await getUserSession();
  const actor = {
    actorType: (user ? 'user' : 'guest') as 'user' | 'guest',
    userId: user?.userId,
    guestSessionId: sanitizeGuestSessionId(req.headers.get('x-guest-session-id'), `guest_${ip}`),
    correlationId: newId(),
  };

  try {
    const result = await runCompanionTurn({
      conversationId: parsed.data.conversationId,
      message: parsed.data.message,
      contextScriptureSlug: parsed.data.contextScriptureSlug,
      contextVerseNumber: parsed.data.contextVerseNumber,
      actor,
      signal: req.signal,
    });

    if (parsed.data.stream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          const words = result.content.split(/(\s+)/);
          for (const w of words) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'text', delta: w })}\n\n`));
          }
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: 'meta',
                conversationId: result.conversationId,
                provider: result.provider,
                model: result.model,
                toolResults: result.toolResults,
                usage: result.usage,
              })}\n\n`
            )
          );
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        },
      });
      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        },
      });
    }

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ConversationAccessError) {
      return NextResponse.json({ error: 'Conversation not found or access denied' }, { status: 403 });
    }
    if (err instanceof DailyQuotaError) {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    return NextResponse.json(
      { error: 'AI Companion is temporarily unavailable. Please try again.' },
      { status: 502 }
    );
  }
}
