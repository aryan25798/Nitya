-- ==============================================================================
-- NityaDham Ecosystem — Migration 0003: Complete RLS Hardening & FK Indexes
-- Fixes Supabase Security Advisor findings:
--   - rls_disabled_in_public (17 tables)
--   - function_search_path_mutable (public.prevent_audit_log_mutation)
-- Fixes Supabase Performance Advisor findings:
--   - unindexed_foreign_keys (22 foreign keys)
-- Strictly additive & non-destructive. Zero data modification.
-- ==============================================================================

-- 1. Enable RLS on ALL remaining public tables (default-deny for PostgREST anon/authenticated)
ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE scripture_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_verification_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE audio_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE routine_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE panchang_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_tool_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mcp_server_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE mcp_execution_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE bulk_job_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE bulk_job_failures ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;

-- 2. Explicit public read policies ONLY for intentionally public catalog data
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_published_translations') THEN
    CREATE POLICY public_read_published_translations ON translations
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM scripture_verses v
          JOIN scriptures s ON s.id = v.scripture_id
          WHERE v.id = translations.verse_id
            AND s.publication_status = 'published'
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_published_transliterations') THEN
    CREATE POLICY public_read_published_transliterations ON transliterations
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM scripture_verses v
          JOIN scriptures s ON s.id = v.scripture_id
          WHERE v.id = transliterations.verse_id
            AND s.publication_status = 'published'
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_published_puja_steps') THEN
    CREATE POLICY public_read_published_puja_steps ON puja_steps
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM puja_guides g
          WHERE g.id = puja_steps.puja_id
            AND g.publication_status = 'published'
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_published_audio_assets') THEN
    CREATE POLICY public_read_published_audio_assets ON audio_assets
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM scriptures s
          WHERE s.id = audio_assets.scripture_id
            AND s.publication_status = 'published'
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_panchang_records') THEN
    CREATE POLICY public_read_panchang_records ON panchang_records
      FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_content_sources') THEN
    CREATE POLICY public_read_content_sources ON content_sources
      FOR SELECT USING (true);
  END IF;
END $$;

-- 3. Fix mutable search_path on immutable audit log trigger function
ALTER FUNCTION public.prevent_audit_log_mutation() SET search_path = public, pg_temp;

-- 4. Covering indexes for all 22 unindexed foreign keys
CREATE INDEX IF NOT EXISTS idx_admin_role_permissions_permission_id ON admin_role_permissions(permission_id);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin_id ON admin_sessions(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_users_role_id ON admin_users(role_id);
CREATE INDEX IF NOT EXISTS idx_ai_tool_executions_message_id ON ai_tool_executions(message_id);
CREATE INDEX IF NOT EXISTS idx_audio_assets_scripture_id ON audio_assets(scripture_id);
CREATE INDEX IF NOT EXISTS idx_bookmarks_scripture_id ON bookmarks(scripture_id);
CREATE INDEX IF NOT EXISTS idx_bulk_job_failures_item_id ON bulk_job_failures(item_id);
CREATE INDEX IF NOT EXISTS idx_bulk_jobs_approved_by_admin_id ON bulk_jobs(approved_by_admin_id);
CREATE INDEX IF NOT EXISTS idx_bulk_jobs_initiated_by_admin_id ON bulk_jobs(initiated_by_admin_id);
CREATE INDEX IF NOT EXISTS idx_content_verification_records_reviewer ON content_verification_records(reviewer_admin_id);
CREATE INDEX IF NOT EXISTS idx_content_verification_records_scripture ON content_verification_records(scripture_id);
CREATE INDEX IF NOT EXISTS idx_platform_settings_updated_by ON platform_settings(updated_by_admin_id);
CREATE INDEX IF NOT EXISTS idx_playlist_items_scripture_id ON playlist_items(scripture_id);
CREATE INDEX IF NOT EXISTS idx_reading_history_scripture_id ON reading_history(scripture_id);
CREATE INDEX IF NOT EXISTS idx_reminders_routine_id ON reminders(routine_id);
CREATE INDEX IF NOT EXISTS idx_routine_completions_user_id ON routine_completions(user_id);
CREATE INDEX IF NOT EXISTS idx_routine_steps_scripture_id ON routine_steps(scripture_id);
CREATE INDEX IF NOT EXISTS idx_scripture_versions_changed_by ON scripture_versions(changed_by_admin_id);
CREATE INDEX IF NOT EXISTS idx_scriptures_created_by_admin ON scriptures(created_by_admin_id);
CREATE INDEX IF NOT EXISTS idx_scriptures_source_id ON scriptures(source_id);
CREATE INDEX IF NOT EXISTS idx_translations_source_id ON translations(source_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
