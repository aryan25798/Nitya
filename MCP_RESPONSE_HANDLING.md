# MCP Response Handling

## 1. Root Cause of the Previous Defect

Previously, the AI Spiritual Companion API (`/api/ai/chat`) and UI (`src/app/(user)/companion/page.tsx`) forwarded raw `toolResults` arrays directly to the browser and rendered tool names, statuses, and raw JSON fragments (`MCP Tool`, `SUCCESS`, tool arguments/metadata) inside normal user conversations.

## 2. Updated Architecture

Implemented the clean LLM + MCP pipeline:

```text
User request
  → Authenticated session check (401 if missing)
  → Prompt injection / guardrail check
  → Scoped pageContext sanitization
  → LLM reasoning + authorized MCP tool selection
  → Backend MCP execution (user-scoped authorization, rate limits, timeouts)
  → Structured tool result (kept strictly server-side)
  → LLM synthesis turn (natural language, zero raw JSON/tool tags)
  → Clean response { conversationId, blocked, content, references }
  → User interface (warm prose + clickable reference chips)
```

## 3. Key Code Changes

### `src/lib/ai/orchestrator.ts`
- Enforces `UnauthorizedCompanionError` when `!actor.userId`.
- Accepts narrowly scoped `pageContext` (`page`, `scriptureSlug`, `scriptureTitle`, `verseNumber`, `mantra`, `beadCount`, `completedMalas`, `panchangDate`, `panchangCity`, `tithi`, `nakshatra`, `pujaSlug`, `pujaTitle`, `selectedCollection`) and sanitizes all fields before supplying them to the model.
- Updated `SYSTEM_PROMPT` to explicitly forbid raw JSON, tool names, `MCP Tool`, `SUCCESS`, or fabricated scripture verses.
- Forces a final natural-language synthesis turn (`tools: undefined`) when the tool-calling loop ends without final text.
- Provides a clean natural-language `formatNaturalFallback()` when no external LLM API key is configured (`AI_PROVIDER=none`), returning readable guidance and `references` without ever printing raw JSON.
- Returns **only**: `{ conversationId, blocked, content, references }` — no `toolResults`, no `toolName`, and no internal execution status.

### `src/app/api/ai/chat/route.ts`
- Requires a valid verified user session (`401` otherwise).
- Passes `pageContext` to `runCompanionTurn()`.
- Streams/returns only `{ type: 'text', delta }` and `{ type: 'meta', conversationId, references }` — zero `toolResults` serialized to the client.

### Developer & Admin Observability Preserved
- Complete internal MCP execution records (`ai_tool_executions` and `mcp_execution_logs`) remain stored in PostgreSQL with correlation IDs, duration, status, and redaction.
- Authorized administrators continue to inspect tool logs and failures inside the protected Superadmin portal (`/superadmin/ai/conversations`, `/superadmin/ai/mcp`, `/superadmin/ai/providers`).

## 4. Verification

- **Unit/Integration (`tests/integration/auth-mcp-upgrade.test.ts`)**: Verified that `runCompanionTurn` rejects unauthenticated calls, MCP read tools reject unauthenticated callers, and `"Show me Hanuman Chalisa in Hindi with meaning"` returns clean natural-language text + structured `references` with **zero** `MCP Tool`, `SUCCESS`, `search_scriptures`, `get_scripture`, `{"`, or `toolResults` keys.
- **Playwright E2E (`tests/e2e/auth-global-companion.spec.ts`)**: Verified directly inside the Global Companion drawer on `/reader/hanuman-chalisa` that the rendered user transcript contains zero `MCP Tool`, `search_scriptures`, `get_scripture`, or `"toolName"` strings.
