-- ==============================================================================
-- NityaDham Ecosystem — Supabase PostgreSQL Row-Level Security (RLS) Policies
-- Applied in production Supabase PostgreSQL environments.
-- Service-role backend bypasses RLS and enforces fine-grained RBAC + audit logs.
-- ==============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE playlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE routine_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE reading_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE japamala_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE japamala_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE scriptures ENABLE ROW LEVEL SECURITY;
ALTER TABLE scripture_verses ENABLE ROW LEVEL SECURITY;
ALTER TABLE translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE transliterations ENABLE ROW LEVEL SECURITY;
ALTER TABLE festivals ENABLE ROW LEVEL SECURITY;
ALTER TABLE puja_guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE puja_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE bulk_jobs ENABLE ROW LEVEL SECURITY;

-- Public read policies for published sacred content only
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_published_scriptures') THEN
    CREATE POLICY public_read_published_scriptures ON scriptures
      FOR SELECT USING (publication_status = 'published');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_published_festivals') THEN
    CREATE POLICY public_read_published_festivals ON festivals
      FOR SELECT USING (publication_status = 'published');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_published_pujas') THEN
    CREATE POLICY public_read_published_pujas ON puja_guides
      FOR SELECT USING (publication_status = 'published');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_published_verses') THEN
    CREATE POLICY public_read_published_verses ON scripture_verses
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM scriptures s
          WHERE s.id = scripture_verses.scripture_id
            AND s.publication_status = 'published'
        )
      );
  END IF;
END $$;

-- Strictly deny anonymous/direct client access to admin, audit, and bulk tables.
-- (In PostgreSQL, enabling RLS with no permissive policies defaults to DENY ALL
--  for non-superuser/non-service-role roles.)
