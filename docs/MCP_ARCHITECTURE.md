# MCP Architecture

NityaDham uses the official **`@modelcontextprotocol/sdk`** (`McpServer`, `Client`, and `InMemoryTransport`) to decouple AI reasoning from platform capabilities.

## Execution Flow (`src/lib/mcp/host.ts`)

1. The AI provider returns a tool call request (or a client calls `POST /api/mcp`).
2. The MCP Host verifies the tool exists in the allowlisted catalog (`ALL_MCP_TOOLS`).
3. It checks `mcp_server_registry` in PostgreSQL to ensure the domain and specific tool are enabled.
4. It validates `ActorContext`: tools marked `requiresAuth: true` are denied (`status: 'denied'`) for guests.
5. It applies sliding-window rate limiting per `(domain, actor)`.
6. For mutating tools, it checks `idempotency_key` in `ai_tool_executions` to prevent duplicate writes.
7. It spins up an in-process `InMemoryTransport` linked pair between the `McpServer` domain and `Client`, enforcing a configurable timeout (`timeout_ms`).
8. Every execution outcome (`success`, `denied`, `validation_error`, `timeout`, `error`) is persisted to `mcp_execution_logs`.

## Security Boundaries

- **No unrestricted SQL**.
- **No shell execution**.
- **No arbitrary filesystem access**.
- **No AI scripture modification** — Scripture MCP is strictly read-only.
