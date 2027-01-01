# PRIVACY_AUDIT.md

## Scope & India DPDP Act 2023 Assessment
This technical review evaluates personal data handling across NityaDham. **Legal compliance cannot be certified from code alone** — formal sign-off by qualified privacy counsel is required before launch.

## Personal Data Inventory
| Data Category | Storage Table | Access Control | Retention / Deletion Notes |
|---|---|---|---|
| Account email & hashed password | `users` | Default-deny RLS + server-side auth | `scrypt` hashed; never exported |
| Profile preferences (city, language) | `user_profiles`, `user_preferences` | User-scoped APIs + RLS | Required for Panchang/script localization |
| Sessions (IP, User-Agent, hashed token) | `user_sessions`, `admin_sessions` | Default-deny RLS | Revoked on logout/suspension |
| Routines, playlists, bookmarks, Japamala | `playlists`, `routines`, `bookmarks`, `japamala_sessions` | User-scoped + guest local IndexedDB | Sync merge preserves non-destructive updates |
| AI Conversations & tool logs | `ai_conversations`, `ai_messages`, `ai_tool_executions` | User-scoped; admin requires `conversations.read` + logged reason | Third-party AI provider receives user prompt + context |
| Audit trails | `audit_logs` | Immutable DB trigger; `audit.read` only | Tamper-evident record of privileged access |

## Third-Party Data Sharing (AI Providers)
- When `AI_PROVIDER=openai` or `gemini` is enabled, user messages and bounded conversation history (last 12 messages) are sent to OpenAI or Google Gemini servers.
- `redactSecrets()` scrubs accidental API keys, bearer tokens, and passwords prior to persistence.
- `public/sw.js` (`nityadham-v2`) excludes `/api/ai`, `/api/nitya`, `/api/japamala`, `/api/reminders`, `/api/sync`, `/api/auth`, `/api/admin`, and `/superadmin` from Cache Storage.

## Items Requiring Legal / Product-Owner Review Before Launch
1. Publish a formal **Privacy Notice & Terms of Service** referencing India's Digital Personal Data Protection Act, 2023 (consent purpose, cross-border AI processing disclosure, retention schedules, withdrawal flow).
2. Appoint a **Grievance Officer** and publish contact details.
3. Execute **Data Processing Agreements (DPAs)** with Supabase, OpenAI, and Google (Gemini) as applicable.
4. Implement automated self-service **user account deletion & full personal data export** workflows with defined retention windows.
5. Enforce automated **TTL purging** for expired `user_sessions`, `admin_sessions`, and old `ai_conversations` per policy.
