export type AIProviderName = 'openai' | 'gemini';

export interface AIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  toolCallId?: string;
  toolName?: string;
  toolCalls?: AIToolCall[];
}

export interface AIToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema object
}

export interface AIToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface AIUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface AIGenerateRequest {
  messages: AIMessage[];
  tools?: AIToolDefinition[];
  model?: string;
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
}

export interface AIGenerateResponse {
  provider: AIProviderName;
  model: string;
  content: string;
  toolCalls: AIToolCall[];
  usage: AIUsage;
  latencyMs: number;
}

export type AIStreamChunk =
  | { type: 'text'; delta: string }
  | { type: 'tool_call'; call: AIToolCall }
  | { type: 'usage'; usage: AIUsage }
  | { type: 'done' };

export interface AIHealthStatus {
  provider: AIProviderName;
  configured: boolean;
  healthy: boolean;
  model: string;
  latencyMs: number;
  error?: string;
}

export interface AIProvider {
  readonly name: AIProviderName;
  isConfigured(): boolean;
  generateResponse(req: AIGenerateRequest): Promise<AIGenerateResponse>;
  streamResponse(req: AIGenerateRequest): AsyncGenerator<AIStreamChunk>;
  executeToolCall(
    req: AIGenerateRequest,
    toolCall: AIToolCall,
    toolResult: unknown
  ): Promise<AIGenerateResponse>;
  generateStructuredOutput<T>(req: AIGenerateRequest, schema: Record<string, unknown>): Promise<T>;
  getUsage(): AIUsage;
  healthCheck(): Promise<AIHealthStatus>;
}
