# AI Agent Architecture

NityaDham implements a single, disciplined, provider-independent AI Companion orchestrated through `src/lib/ai/orchestrator.ts`.

## Provider Interface (`src/lib/ai/types.ts`)

Both `OpenAIProvider` (`src/lib/ai/providers/openai.ts`) and `GeminiProvider` (`src/lib/ai/providers/gemini.ts`) implement:
- `generateResponse(req)`
- `streamResponse(req)`
- `executeToolCall(req, toolCall, toolResult)`
- `generateStructuredOutput<T>(req, schema)`
- `getUsage()`
- `healthCheck()`

## Routing & Fallback (`src/lib/ai/router.ts`)

- Neither OpenAI nor Gemini is mandatory.
- Provider selection is driven by `AI_PROVIDER` env var or `platform_settings` (`ai.active_provider`).
- Cross-provider fallback executes **only** when `ai.fallback_enabled` is explicitly `true` and the secondary provider's key is configured.
- When no external API key is configured, the companion transparently operates in `mcp-direct` mode, querying verified MCP tools directly without fabricating AI text.

## Safety Controls

- Prompt-injection screening (`detectPromptInjection`) blocks jailbreaks, raw SQL requests, and secret exfiltration.
- Secret redaction (`redactSecrets`) strips keys and tokens before persisting messages.
- Context window bounded to the last 12 messages for token cost control.
- Tool calls per turn bounded to 3 to prevent runaway loops.
