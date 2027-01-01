import type {
  AIGenerateRequest,
  AIGenerateResponse,
  AIHealthStatus,
  AIProvider,
  AIStreamChunk,
  AIToolCall,
  AIUsage,
} from '../types';

export interface GeminiProviderConfig {
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
}

export class GeminiProvider implements AIProvider {
  public readonly name = 'gemini' as const;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private cumulativeUsage: AIUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

  constructor(config: GeminiProviderConfig = {}) {
    this.apiKey = config.apiKey ?? process.env.GEMINI_API_KEY ?? '';
    this.model = config.model ?? process.env.GEMINI_MODEL ?? 'gemini-2.0-flash';
    this.baseUrl = (config.baseUrl ?? process.env.GEMINI_BASE_URL ?? 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, '');
    this.timeoutMs = config.timeoutMs ?? Number(process.env.AI_REQUEST_TIMEOUT_MS || 25000);
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey.trim());
  }

  private buildBody(req: AIGenerateRequest, extra: Record<string, unknown> = {}) {
    const systemParts = req.messages
      .filter((m) => m.role === 'system')
      .map((m) => ({ text: m.content }));

    const contents = req.messages
      .filter((m) => m.role !== 'system')
      .map((m) => {
        if (m.role === 'tool') {
          let parsed: unknown = {};
          try {
            parsed = JSON.parse(m.content);
          } catch {
            parsed = { output: m.content };
          }
          return {
            role: 'function',
            parts: [{ functionResponse: { name: m.toolName || 'tool', response: { result: parsed } } }],
          };
        }
        if (m.role === 'assistant' && m.toolCalls && m.toolCalls.length > 0) {
          return {
            role: 'model',
            parts: m.toolCalls.map((tc) => ({ functionCall: { name: tc.name, args: tc.arguments } })),
          };
        }
        return {
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        };
      });

    const tools =
      req.tools && req.tools.length > 0
        ? [
            {
              functionDeclarations: req.tools.map((t) => ({
                name: t.name,
                description: t.description,
                parameters: t.parameters,
              })),
            },
          ]
        : undefined;

    return {
      ...(systemParts.length > 0 ? { systemInstruction: { parts: systemParts } } : {}),
      contents,
      ...(tools ? { tools } : {}),
      generationConfig: {
        maxOutputTokens: req.maxTokens ?? Number(process.env.AI_MAX_TOKENS_PER_REQUEST || 1024),
        temperature: req.temperature ?? 0.4,
        ...extra,
      },
    };
  }

  private combineSignals(external?: AbortSignal): AbortSignal {
    const timeout = AbortSignal.timeout(this.timeoutMs);
    if (!external) return timeout;
    return AbortSignal.any([external, timeout]);
  }

  async generateResponse(req: AIGenerateRequest): Promise<AIGenerateResponse> {
    if (!this.isConfigured()) throw new Error('Gemini provider is not configured (GEMINI_API_KEY missing)');
    const model = req.model || this.model;
    const startedAt = Date.now();
    const url = `${this.baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: this.combineSignals(req.signal),
      body: JSON.stringify(this.buildBody(req)),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini API error ${res.status}: ${errText.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            functionCall?: { name: string; args?: Record<string, unknown> };
          }>;
        };
      }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
    };

    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const content = parts.map((p) => p.text ?? '').join('');
    const toolCalls: AIToolCall[] = parts
      .filter((p) => p.functionCall)
      .map((p, idx) => ({
        id: `gemini_call_${Date.now()}_${idx}`,
        name: p.functionCall!.name,
        arguments: p.functionCall!.args ?? {},
      }));

    const usage: AIUsage = {
      promptTokens: data.usageMetadata?.promptTokenCount ?? 0,
      completionTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
      totalTokens: data.usageMetadata?.totalTokenCount ?? 0,
    };
    this.cumulativeUsage.promptTokens += usage.promptTokens;
    this.cumulativeUsage.completionTokens += usage.completionTokens;
    this.cumulativeUsage.totalTokens += usage.totalTokens;

    return {
      provider: 'gemini',
      model,
      content,
      toolCalls,
      usage,
      latencyMs: Date.now() - startedAt,
    };
  }

  async *streamResponse(req: AIGenerateRequest): AsyncGenerator<AIStreamChunk> {
    if (!this.isConfigured()) throw new Error('Gemini provider is not configured');
    const model = req.model || this.model;
    const url = `${this.baseUrl}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(this.apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: this.combineSignals(req.signal),
      body: JSON.stringify(this.buildBody(req)),
    });

    if (!res.ok || !res.body) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini stream error ${res.status}: ${errText.slice(0, 300)}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const raw of lines) {
        const line = raw.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload) continue;
        try {
          const parsed = JSON.parse(payload) as {
            candidates?: Array<{
              content?: {
                parts?: Array<{
                  text?: string;
                  functionCall?: { name: string; args?: Record<string, unknown> };
                }>;
              };
            }>;
            usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
          };
          const parts = parsed.candidates?.[0]?.content?.parts ?? [];
          for (const p of parts) {
            if (p.text) yield { type: 'text', delta: p.text };
            if (p.functionCall) {
              yield {
                type: 'tool_call',
                call: {
                  id: `gemini_call_${Date.now()}_${p.functionCall.name}`,
                  name: p.functionCall.name,
                  arguments: p.functionCall.args ?? {},
                },
              };
            }
          }
          if (parsed.usageMetadata) {
            yield {
              type: 'usage',
              usage: {
                promptTokens: parsed.usageMetadata.promptTokenCount ?? 0,
                completionTokens: parsed.usageMetadata.candidatesTokenCount ?? 0,
                totalTokens: parsed.usageMetadata.totalTokenCount ?? 0,
              },
            };
          }
        } catch {
          // ignore malformed SSE chunk
        }
      }
    }
    yield { type: 'done' };
  }

  async executeToolCall(
    req: AIGenerateRequest,
    toolCall: AIToolCall,
    toolResult: unknown
  ): Promise<AIGenerateResponse> {
    return this.generateResponse({
      ...req,
      messages: [
        ...req.messages,
        { role: 'assistant', content: '', toolCalls: [toolCall] },
        {
          role: 'tool',
          toolCallId: toolCall.id,
          toolName: toolCall.name,
          content: JSON.stringify(toolResult),
        },
      ],
    });
  }

  async generateStructuredOutput<T>(req: AIGenerateRequest, schema: Record<string, unknown>): Promise<T> {
    if (!this.isConfigured()) throw new Error('Gemini provider is not configured');
    const model = req.model || this.model;
    const url = `${this.baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: this.combineSignals(req.signal),
      body: JSON.stringify(
        this.buildBody(req, {
          responseMimeType: 'application/json',
          responseSchema: schema,
        })
      ),
    });
    if (!res.ok) throw new Error(`Gemini structured output error ${res.status}`);
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    return JSON.parse(text) as T;
  }

  getUsage(): AIUsage {
    return { ...this.cumulativeUsage };
  }

  async healthCheck(): Promise<AIHealthStatus> {
    if (!this.isConfigured()) {
      return {
        provider: 'gemini',
        configured: false,
        healthy: false,
        model: this.model,
        latencyMs: 0,
        error: 'GEMINI_API_KEY not configured',
      };
    }
    const startedAt = Date.now();
    try {
      const url = `${this.baseUrl}/models/${encodeURIComponent(this.model)}?key=${encodeURIComponent(this.apiKey)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      return {
        provider: 'gemini',
        configured: true,
        healthy: res.ok,
        model: this.model,
        latencyMs: Date.now() - startedAt,
        error: res.ok ? undefined : `HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        provider: 'gemini',
        configured: true,
        healthy: false,
        model: this.model,
        latencyMs: Date.now() - startedAt,
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  }
}
