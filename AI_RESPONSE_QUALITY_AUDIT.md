# AI Response Quality Audit

- **Clean Natural-Language Pipeline:** Raw MCP JSON, tool names, and `"MCP Tool"` / `"SUCCESS"` status logs are never exposed to users in either live LLM mode or `AI_PROVIDER=none` fallback mode (`auth-global-companion.spec.ts`, `companion-discovery-nitya.test.ts`).
- **Intelligent Discovery & Creation:**
  - Searches local verified archive first (`search_scriptures`).
  - Automatically discovers approved external sources (`search_external_scripture_sources`) when missing locally (e.g., **Durga Saptashati / Devi Mahatmya / Chandi Path** — 13 chapters from Markandeya Purana).
  - Supports clearly labelled **AI-Composed Devotional Prayers** when explicitly requested/authorized, never claiming generated text as canonical scripture.
  - Honestly reports duplicates (`alreadyExists: true`) and backend failures (never falsely confirming saved).
- **Provider Abstraction:** Supports OpenAI and Gemini independently via environment variables (`AI_PROVIDER`, `OPENAI_API_KEY`, `GEMINI_API_KEY`). No keys exposed in frontend bundles.
- **Limitation:** Automated test suite runs with `AI_PROVIDER=none` (plus HTTP-mocked OpenAI & Gemini unit tests in `backend.test.ts`). Manual live multi-turn quality verification is recommended against your configured `OPENAI_API_KEY`.
