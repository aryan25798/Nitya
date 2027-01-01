# AI & MCP Security Audit

- **MCP Architecture:** 37 schema-validated tools across 6 domains (`scripture`, `personal_library`, `panchang`, `japamala`, `puja`, `reminder`) running over `@modelcontextprotocol/sdk` `InMemoryTransport`.
- **Zero Anonymous Execution:** `executeMcpTool()` denies calls without an authenticated `userId` or `adminId` (`backend.test.ts`).
- **Least Privilege & Provenance Enforcement:**
  - `save_nitya_entry` enforces server-side provenance: `archive` hydrates strictly from published `scriptures`; `external_source` requires an allowlisted HTTPS URL; `ai_composed` ALWAYS forces `verification_status = 'ai_composed'` and `is_user_created = true`.
  - `updateNityaEntry` blocks edits to canonical `archive` `original_text` (`403`).
- **Prompt Injection Defense:** `detectPromptInjection()` blocks prompt-injection / permission-override attempts; tool outputs are wrapped as `{ untrusted_tool_data: true, payload }` and redacted via `redactSecrets()`.
- **External Discovery SSRF Allowlist:** Only `sa.wikisource.org`, `hi.wikisource.org`, `en.wikisource.org`, `en.wikipedia.org`, and `sanskritdocuments.org` over HTTPS with no redirects/ports/credentials. Tested in `companion-discovery-nitya.test.ts` (Test 3).
- **Rate Limits & Quotas:** Per-domain MCP rate limits (`mcp_server_registry`) and per-user 24h AI request quota (`AI_DAILY_REQUEST_LIMIT_PER_USER`).
