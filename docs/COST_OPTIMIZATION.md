# Cost Optimization

- **Zero-Cost Local Dev**: Embedded `@electric-sql/pglite` eliminates local Docker or paid DB requirements.
- **Free-Tier Friendly Production**: Next.js deploys cleanly on Vercel or Cloudflare Pages; PostgreSQL migrations run directly on Supabase Free/Pro tiers with connection pooling (`PG_POOL_MAX`).
- **Offload Everyday Usage**: Static reading, offline scriptures, Japamala counting, and client-side Canvas Verse Card PNG generation consume zero server compute or AI tokens.
- **Quota-Aware AI**: `AI_MAX_TOKENS_PER_REQUEST`, `AI_DAILY_REQUEST_LIMIT_PER_USER`, and graceful `mcp-direct` fallback preserve core functionality even when AI quotas are exhausted or unconfigured.
- *Note*: Free tiers are quota-limited and subject to vendor changes; AI API tokens incur metered provider costs when enabled.
