# MCP Multilingual Audit

## 1. Tool-by-Tool Multilingual Review

| MCP Domain | Tool | Language Support Added | Search Normalization | Notes |
| --- | --- | --- | --- | --- |
| `scripture` | `search_scriptures` | `language?: 'hi'\|'hinglish'\|'en'\|'sa'` | Yes (`normalizeMultilingualQuery`) | Matches `title`, `subtitle`, `summary`, `deity`, `slug`, and `search_aliases` JSONB |
| `scripture` | `get_scripture` | Preserves original language & script | — | Never overwrites original text |
| `scripture` | `get_verses` | Preserves original text verbatim | — | Original verse text unchanged |
| `scripture` | `get_translations` | `languageCode: 'en'\|'hi'\|'hinglish'\|'sa'` | — | Returns `available: false`, `availableLanguages`, and explicit non-fabrication `notice` when missing |
| `scripture` | `get_transliteration` | Returns verified IAST script | — | Separate from language |
| `panchang` | `get_festival` | `language?: 'hi'\|'hinglish'\|'en'\|'sa'` | Yes (`normalizeMultilingualQuery`) | Searches `search_aliases` |
| `puja` | `search_puja_guides` | `language?: 'hi'\|'hinglish'\|'en'\|'sa'` | Yes (`normalizeMultilingualQuery`) | Searches `search_aliases` |
| `reminder` | `create_reminder` | `languageCode?: 'hi'\|'hinglish'\|'en'\|'sa'` | — | Defaults to `user_profiles.preferred_language`, returns localized `notificationMessage` |

## 2. Strict Non-Substitution & Privacy Guarantees

- When a requested translation is absent (e.g., `languageCode: 'sa'` on a verse that only has `en` and `hi`), `get_translations` returns **`available: false`**, an empty `translations: []` array, the list of `availableLanguages`, and a strict notice telling the LLM not to fabricate or silently substitute another language.
- All MCP tool calls continue to require an authenticated user or admin identity (`actor.userId || actor.adminId`).
- Internal MCP tool logs remain strictly in PostgreSQL (`ai_tool_executions`, `mcp_execution_logs`) and `/superadmin/ai/*` — never exposed in normal user chat payloads.

## 3. Automated Test Evidence

- `tests/integration/multilingual.test.ts`:
  - `get_translations` for missing `sa` returns `available: false`, `translations: []`, `availableLanguages: ['hi', 'en']`.
  - `search_scriptures` with Sanskrit query `हनुमच्चालीसा अन्वेषय` resolves and returns `hanuman-chalisa`.
- Full Vitest suite: **6/6 files, 66/66 tests passed**.
