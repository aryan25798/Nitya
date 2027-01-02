import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';
import { checkRateLimitAsync, getClientIp } from '@/lib/security/rate-limit';
import {
  ConversationAccessError,
  DailyQuotaError,
  runCompanionTurn,
  UnauthorizedCompanionError,
} from '@/lib/ai/orchestrator';

const PageContextSchema = z
  .object({
    page: z.string().max(40).optional(),
    scriptureSlug: z.string().max(120).optional(),
    scriptureTitle: z.string().max(120).optional(),
    verseNumber: z.number().int().min(1).max(10000).optional(),
    mantra: z.string().max(120).optional(),
    beadCount: z.number().int().min(0).max(108).optional(),
    completedMalas: z.number().int().min(0).max(10000).optional(),
    panchangDate: z.string().max(20).optional(),
    panchangCity: z.string().max(80).optional(),
    tithi: z.string().max(80).optional(),
    nakshatra: z.string().max(80).optional(),
    pujaSlug: z.string().max(120).optional(),
    pujaTitle: z.string().max(120).optional(),
    selectedCollection: z.string().max(120).optional(),
  })
  .optional();

const ChatSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().min(1).max(2000),
  language: z.enum(['hi', 'hinglish', 'en', 'sa']).optional(),
  contextScriptureSlug: z.string().max(120).optional(),
  contextVerseNumber: z.number().int().min(1).max(10000).optional(),
  pageContext: PageContextSchema,
  stream: z.boolean().optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`ai:chat:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded. Please pause briefly.' }, { status: 429 });
  }

  // Strictly require an authenticated, verified user session
  const user = await getUserSession();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = ChatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid chat message' }, { status: 400 });
  }

  const actor = {
    actorType: 'user' as const,
    userId: user.userId,
    correlationId: newId(),
  };

  try {
    const effectiveLanguage = parsed.data.language ?? user.aiLanguage ?? user.preferredLanguage ?? 'en';

    // True live SSE streaming: opens stream immediately & emits tokens as provider yields them
    if (parsed.data.stream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          try {
            const result = await runCompanionTurn({
              conversationId: parsed.data.conversationId,
              message: parsed.data.message,
              language: effectiveLanguage,
              contextScriptureSlug: parsed.data.contextScriptureSlug,
              contextVerseNumber: parsed.data.contextVerseNumber,
              pageContext: parsed.data.pageContext,
              actor,
              signal: req.signal,
              onTextDelta: (delta) => {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ type: 'text', delta })}\n\n`)
                );
              },
            });
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  type: 'meta',
                  conversationId: result.conversationId,
                  references: result.references,
                })}\n\n`
              )
            );
            controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          } catch (err) {
            const msg =
              err instanceof DailyQuotaError
                ? err.message
                : err instanceof ConversationAccessError
                  ? 'Conversation not found or access denied'
                  : 'The Spiritual Companion is momentarily unavailable. Please try again.';
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'text', delta: msg })}\n\n`)
            );
            controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          } finally {
            controller.close();
          }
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

    const result = await runCompanionTurn({
      conversationId: parsed.data.conversationId,
      message: parsed.data.message,
      language: effectiveLanguage,
      contextScriptureSlug: parsed.data.contextScriptureSlug,
      contextVerseNumber: parsed.data.contextVerseNumber,
      pageContext: parsed.data.pageContext,
      actor,
      signal: req.signal,
    });

    // Public response NEVER includes raw toolResults, MCP tool names, or internal execution logs!
    return NextResponse.json({
      conversationId: result.conversationId,
      blocked: result.blocked,
      content: result.content,
      references: result.references,
    });
  } catch (err) {
    if (err instanceof UnauthorizedCompanionError) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (err instanceof ConversationAccessError) {
      return NextResponse.json({ error: 'Conversation not found or access denied' }, { status: 403 });
    }
    if (err instanceof DailyQuotaError) {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    return NextResponse.json(
      { error: 'The Spiritual Companion is momentarily unavailable. Please try again.' },
      { status: 502 }
    );
  }
}
