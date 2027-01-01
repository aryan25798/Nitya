# AI_MCP_IMPROVEMENT_PLAN.md

Deep architectural improvement plan for `src/lib/ai/*`, `src/lib/mcp/*`, `src/app/api/ai/chat/route.ts`, and `src/app/(user)/companion/page.tsx`.

---

## 1. Current State Assessment
**What is already strong:**
- Genuine `@modelcontextprotocol/sdk@1.32.3` host/client over `InMemoryTransport` across 6 clean domains (31 tools).
- Strict separation of `OpenAIProvider` (`src/lib/ai/providers/openai.ts`) and `GeminiProvider` (`src/lib/ai/providers/gemini.ts`) with env-driven routing (`src/lib/ai/router.ts`).
- Bounded 4-round tool loop (`src/lib/ai/orchestrator.ts`), `ConversationAccessError` IDOR protection, direct prompt-injection guardrails, untrusted tool-output fencing, secret redaction, per-domain DB enable/disable registry, and idempotency keys.

**Key architectural recommendation:** **DO NOT add multiple autonomous agents.** A single well-engineered orchestrator + 6 narrowly scoped MCP domains is simpler, faster, cheaper, easier to audit, and much safer than multi-agent graphs for a spiritual platform.

---

## 2. Priority Improvements

### AI-01 (P0): Replace Fake Word-Split SSE With Real Provider Streaming
- **Current defect:** In `src/app/api/ai/chat/route.ts`, `stream: true` waits for the **entire** `runCompanionTurn()` completion and then emits `result.content.split(/(\s+)/)` synchronously — giving zero time-to-first-token (TTFT) benefit! Meanwhile `src/app/(user)/companion/page.tsx` hardcodes `stream: false`.
- **Fix:** Stream final assistant tokens directly via `activeProvider.streamResponse()` after MCP tool rounds complete, emit structured `tool_start` / `tool_result` SSE events so the UI shows *"Looking up Hanuman Chalisa…"* live, and handle client `AbortSignal` cleanly to stop token billing immediately on cancel.
- **Complexity:** Medium | **Impact:** High | **Cost Impact:** Reduces perceived latency from ~3–5s to ~400–700ms and stops wasted tokens on cancel.

### AI-02 (P0): Replace Raw JSON Tool Dumps With Typed Generative UI Cards & Safe Markdown
- **Current defect:** `src/app/(user)/companion/page.tsx` renders `<pre>{JSON.stringify(tr.data, null, 2)}</pre>` to end users and displays raw unformatted Markdown.
- **Fix:** Render safe Markdown (`react-markdown` or lightweight sanitizer — zero `dangerouslySetInnerHTML`) plus a compact typed card mapper keyed on `toolName`:
  - `search_scriptures` / `get_scripture` → clickable Scripture Card linking to `/reader/[slug]`
  - `get_daily_panchang` → clean Panchang Summary Grid
  - `get_upcoming_observances` → Festival Chip Row
  - `search_puja_guides` → Puja Card linking to `/puja/[slug]`
  - `create_routine` / `create_reminder` / `save_prayer` → Confirmation Badge with direct link to `/nitya` or `/settings`.

### AI-03 (P1): Inject Real Page, Verse & User Preference Context
- **Current defect:** `runCompanionTurn()` accepts `contextScriptureSlug` and `contextVerseNumber`, and sanitizes them properly, **but zero frontend pages send them**. The orchestrator also does not pass the user's preferred language (`en`/`hi`), city, or saved scripture slugs.
- **Fix:**
  - From `reader/[slug]/page.tsx`, pass `{ contextScriptureSlug: slug, contextVerseNumber: verseNum }` to the AI drawer.
  - Append a tiny compact preference header (~40 tokens) to the system prompt: user's preferred language, Panchang city, and active weekday — dramatically improving relevance and cutting unnecessary clarification turns.

### AI-04 (P1): Human-in-the-Loop Confirmation for Mutating MCP Tools
- **Current defect:** Mutating tools (`save_prayer`, `remove_prayer`, `create_playlist`, `create_routine`, `create_reminder`, `cancel_reminder`) can execute automatically inside the LLM loop without explicit user confirmation in the UI.
- **Fix:** Add a `requiresConfirmation: true` flag to mutating MCP tool metadata. When the LLM chooses one, return a structured `pending_action` card (*"Add '15-min Monday Shiva Puja' to My Nitya?"* → **[Confirm]** / **[Cancel]**) whose click hits the deterministic API/MCP endpoint with an idempotency key. Zero accidental user data mutations!

### AI-05 (P1): Wire Conversation History Switcher
- **Current defect:** `/api/ai/conversations` and `/api/ai/conversations/[id]` already exist and are secured, **but `/companion` has no sidebar or button to list, resume, or delete past conversations**.
- **Fix:** Add a collapsible conversation history drawer inside `/companion` plus a *"New Conversation"* button and *"Delete This Chat"* DPDP control.

### AI-06 (P1): Stronger Anti-Hallucination & Provenance Separation
- **Fix:**
  - Require tool responses from `get_verses` / `get_translations` to include a compact `citationId` (e.g. `hanuman-chalisa:1`) and instruct the model to quote Devanagari **verbatim** only from tool results.
  - In the UI, visually frame quoted verified verses in a parchment **Verified Traditional Text** blockquote separate from the assistant's **AI-Assisted Explanation**.
  - On `search_scriptures` empty results, instruct the model to explicitly state *"This text is not yet in NityaDham's verified archive"* rather than recalling lyrics from pre-training memory.

### AI-07 (P1): Token, Tool-Call & Cost Optimization
- **Compact Tool Output Projection:** Currently `orchestrator.ts` serializes full `exec.data` into `workingMessages` — bloated DB columns inflate prompt tokens on rounds 2–4! Return slim LLM-facing projections (e.g., omit UUIDs, timestamps, raw metadata arrays unless explicitly needed).
- **Deterministic Short-Circuit & Cache:** Cache read-only `get_daily_panchang` (keyed by `date:city`) and `get_scripture`/`get_verses` (keyed by `slug:version`) in Upstash/memory so identical queries never re-hit the database or waste tool-loop latency.
- **Response Reuse for Popular Questions:** Cache verified explanations for the top 100 common verse questions (e.g., *"Explain Bhagavad Gita 2.47"*) — serves instantly at **$0 token cost** while clearly tagged as *Cached AI Explanation (reviewed)*.
- **Provider Parity Check:** Normalize tool-calling schemas between OpenAI strict JSON Schema and Gemini `functionDeclarations` (avoid unsupported JSON Schema keywords like `additionalProperties` on Gemini payloads) and run automated contract tests against both adapters.

### AI-08 (P2): Expand MCP Tool Safety & Observability
- Add **per-user daily token budget enforcement** using `AI_DAILY_REQUEST_LIMIT_PER_USER` and `ai_messages` sums (currently env var exists in `.env.example` but is not enforced per user in `orchestrator.ts`!).
- Record **redacted** `arguments` and truncated `result_summary` in `mcp_execution_logs` / `ai_tool_executions` so oversized tool outputs don't bloat PostgreSQL storage on free/low tiers.
