import type {
  AIGenerateRequest,
  AIGenerateResponse,
  AIHealthStatus,
  AIProvider,
  AIStreamChunk,
  AIToolCall,
  AIUsage,
} from '../types';

export interface OpenAIProviderConfig {
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
}

export class OpenAIProvider implements AIProvider {
  public readonly name = 'openai' as const;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private cumulativeUsage: AIUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

  constructor(config: OpenAIProviderConfig = {}) {
    this.apiKey = config.apiKey ?? process.env.OPENAI_API_KEY ?? '';
    this.model = config.model ?? process.env.OPENAI_MODEL ?? 'gpt-4o-mini';
    this.baseUrl = (config.baseUrl ?? process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/$/, '');
    this.timeoutMs = config.timeoutMs ?? Number(process.env.AI_REQUEST_TIMEOUT_MS || 25000);
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey.trim());
  }

  private buildMessages(req: AIGenerateRequest) {
    return req.messages.map((m) => {
      if (m.role === 'tool') {
        return {
          role: 'tool',
          tool_call_id: m.toolCallId || 'call_unknown',
          content: m.content,
        };
      }
      if (m.role === 'assistant' && m.toolCalls && m.toolCalls.length > 0) {
        return {
          role: 'assistant',
          content: m.content || null,
          tool_calls: m.toolCalls.map((tc) => ({
            id: tc.id,
            type: 'function',
            function: { name: tc.name, arguments: JSON.stringify(tc.arguments) },
          })),
        };
      }
      return { role: m.role, content: m.content };
    });
  }

  private buildTools(req: AIGenerateRequest) {
    if (!req.tools || req.tools.length === 0) return undefined;
    return req.tools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));
  }

  private combineSignals(external?: AbortSignal): AbortSignal {
    const timeout = AbortSignal.timeout(this.timeoutMs);
    if (!external) return timeout;
    return AbortSignal.any([external, timeout]);
  }

  async generateResponse(req: AIGenerateRequest): Promise<AIGenerateResponse> {
    if (!this.isConfigured()) throw new Error('OpenAI provider is not configured (OPENAI_API_KEY missing)');
    const model = req.model || this.model;
    const startedAt = Date.now();

    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      signal: this.combineSignals(req.signal),
      body: JSON.stringify({
        model,
        messages: this.buildMessages(req),
        tools: this.buildTools(req),
        max_tokens: req.maxTokens ?? Number(process.env.AI_MAX_TOKENS_PER_REQUEST || 1024),
        temperature: req.temperature ?? 0.4,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`OpenAI API error ${res.status}: ${errText.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }>;
        };
      }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };

    const msg = data.choices?.[0]?.message;
    const toolCalls: AIToolCall[] = (msg?.tool_calls ?? []).map((tc) => {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.function.arguments || '{}');
      } catch {
        args = {};
      }
      return { id: tc.id, name: tc.function.name, arguments: args };
    });

    const usage: AIUsage = {
      promptTokens: data.usage?.prompt_tokens ?? 0,
      completionTokens: data.usage?.completion_tokens ?? 0,
      totalTokens: data.usage?.total_tokens ?? 0,
    };
    this.cumulativeUsage.promptTokens += usage.promptTokens;
    this.cumulativeUsage.completionTokens += usage.completionTokens;
    this.cumulativeUsage.totalTokens += usage.totalTokens;

    return {
      provider: 'openai',
      model,
      content: msg?.content ?? '',
      toolCalls,
      usage,
      latencyMs: Date.now() - startedAt,
    };
  }

  async *streamResponse(req: AIGenerateRequest): AsyncGenerator<AIStreamChunk> {
    if (!this.isConfigured()) throw new Error('OpenAI provider is not configured');
    const model = req.model || this.model;
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      signal: this.combineSignals(req.signal),
      body: JSON.stringify({
        model,
        stream: true,
        messages: this.buildMessages(req),
        tools: this.buildTools(req),
        max_tokens: req.maxTokens ?? Number(process.env.AI_MAX_TOKENS_PER_REQUEST || 1024),
        temperature: req.temperature ?? 0.4,
      }),
    });

    if (!res.ok || !res.body) {
      const errText = await res.text().catch(() => '');
      throw new Error(`OpenAI stream error ${res.status}: ${errText.slice(0, 300)}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const partialTools = new Map<number, { id: string; name: string; args: string }>();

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
        if (payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{
              delta?: {
                content?: string;
                tool_calls?: Array<{ index?: number; id?: string; function?: { name?: string; arguments?: string } }>;
              };
            }>;
            usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
          };
          const delta = parsed.choices?.[0]?.delta;
          if (delta?.content) yield { type: 'text', delta: delta.content };
          if (delta?.tool_calls) {
            for (const tc of delta.tool_calls) {
              const idx = tc.index ?? 0;
              const cur = partialTools.get(idx) ?? { id: tc.id || `call_${idx}`, name: '', args: '' };
              if (tc.id) cur.id = tc.id;
              if (tc.function?.name) cur.name += tc.function.name;
              if (tc.function?.arguments) cur.args += tc.function.arguments;
              partialTools.set(idx, cur);
            }
          }
          if (parsed.usage) {
            yield {
              type: 'usage',
              usage: {
                promptTokens: parsed.usage.prompt_tokens ?? 0,
                completionTokens: parsed.usage.completion_tokens ?? 0,
                totalTokens: parsed.usage.total_tokens ?? 0,
              },
            };
          }
        } catch {
          // ignore malformed SSE chunk
        }
      }
    }

    for (const tc of partialTools.values()) {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.args || '{}');
      } catch {
        args = {};
      }
      yield { type: 'tool_call', call: { id: tc.id, name: tc.name, arguments: args } };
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
    if (!this.isConfigured()) throw new Error('OpenAI provider is not configured');
    const model = req.model || this.model;
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      signal: this.combineSignals(req.signal),
      body: JSON.stringify({
        model,
        messages: this.buildMessages(req),
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'structured_output', schema, strict: false },
        },
      }),
    });
    if (!res.ok) throw new Error(`OpenAI structured output error ${res.status}`);
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = data.choices?.[0]?.message?.content || '{}';
    return JSON.parse(text) as T;
  }

  getUsage(): AIUsage {
    return { ...this.cumulativeUsage };
  }

  async healthCheck(): Promise<AIHealthStatus> {
    if (!this.isConfigured()) {
      return {
        provider: 'openai',
        configured: false,
        healthy: false,
        model: this.model,
        latencyMs: 0,
        error: 'OPENAI_API_KEY not configured',
      };
    }
    const startedAt = Date.now();
    try {
      const res = await fetch(`${this.baseUrl}/models/${encodeURIComponent(this.model)}`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        signal: AbortSignal.timeout(5000),
      });
      return {
        provider: 'openai',
        configured: true,
        healthy: res.ok,
        model: this.model,
        latencyMs: Date.now() - startedAt,
        error: res.ok ? undefined : `HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        provider: 'openai',
        configured: true,
        healthy: false,
        model: this.model,
        latencyMs: Date.now() - startedAt,
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  }
}
