# Database Integrity Audit

- **Migrations Applied (Local PGlite + Live Supabase `pmscddianradgvbvvpzh`):**
  - `0001_initial_schema.sql` (42 core tables + audit immutability trigger)
  - `0002_rls_policies.sql` (RLS + public read policies for published catalog)
  - `0003_security_rls_and_indexes.sql` (remaining RLS + 22 FK covering indexes + `search_path` fix)
  - `0004_auth_verification_and_oauth.sql`
  - `0005_multilingual_preferences_and_search.sql`
  - `0006_structured_nitya_entries.sql` (`nitya_entries` with `UNIQUE (user_id, normalized_key)`)
  - `0007_sankalpas_and_query_indexes.sql` (`sankalpas` + 7 composite/partial indexes)
- **Live Seed Integrity (`npm run db:seed`):** `12` scriptures, `57` verses, `7` pujas, `11` festivals, `5` admins, `24` permissions, `6` MCP servers.
- **Immutability & Constraints:** `trg_audit_logs_immutable` blocks `UPDATE`/`DELETE` on `audit_logs`; `CHECK` constraints enforce valid enums across statuses, origins, verification statuses, languages, and target days; `ON DELETE CASCADE` protects user erasure.
- **Supabase Performance Advisor:** 53 `INFO` `unused_index` notices (expected on a low-traffic pre-launch database with small table row counts; keep indexes for launch scale).
