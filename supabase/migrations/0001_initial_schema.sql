-- ==============================================================================
-- NityaDham Ecosystem — Initial PostgreSQL Schema (42 Core Tables)
-- Compatible with Supabase PostgreSQL 15+ AND local @electric-sql/pglite
-- ==============================================================================

-- 1. Schema migration tracking
CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. End Users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending_deletion', 'deleted')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. User Profiles
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  preferred_language TEXT NOT NULL DEFAULT 'en',
  preferred_script TEXT NOT NULL DEFAULT 'Devanagari',
  city TEXT NOT NULL DEFAULT 'New Delhi',
  latitude DOUBLE PRECISION NOT NULL DEFAULT 28.6139,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 77.2090,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. User Preferences
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'day' CHECK (theme IN ('day', 'evening')),
  font_size TEXT NOT NULL DEFAULT 'md' CHECK (font_size IN ('sm', 'md', 'lg', 'xl')),
  show_transliteration BOOLEAN NOT NULL DEFAULT TRUE,
  show_word_meaning BOOLEAN NOT NULL DEFAULT TRUE,
  show_full_meaning BOOLEAN NOT NULL DEFAULT TRUE,
  default_repeat_mode INTEGER NOT NULL DEFAULT 1 CHECK (default_repeat_mode IN (1, 3, 11, 108)),
  daily_mala_goal INTEGER NOT NULL DEFAULT 1,
  haptics_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. User Sessions
CREATE TABLE IF NOT EXISTS user_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  ip_address TEXT,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Admin Roles
CREATE TABLE IF NOT EXISTS admin_roles (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Admin Permissions
CREATE TABLE IF NOT EXISTS admin_permissions (
  id UUID PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT ''
);

-- 8. Admin Role Permissions
CREATE TABLE IF NOT EXISTS admin_role_permissions (
  role_id UUID NOT NULL REFERENCES admin_roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES admin_permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- 9. Admin Users
CREATE TABLE IF NOT EXISTS admin_users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role_id UUID NOT NULL REFERENCES admin_roles(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'revoked')),
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret TEXT,
  last_login_at TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Admin Sessions (completely isolated from user_sessions)
CREATE TABLE IF NOT EXISTS admin_sessions (
  id UUID PRIMARY KEY,
  admin_id UUID NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  mfa_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ip_address TEXT,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Content Sources
CREATE TABLE IF NOT EXISTS content_sources (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  author_or_lineage TEXT,
  publication_info TEXT,
  url TEXT,
  license_type TEXT NOT NULL DEFAULT 'Public Domain',
  copyright_notes TEXT,
  verified_by_scholar TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Scriptures
CREATE TABLE IF NOT EXISTS scriptures (
  id UUID PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT,
  category TEXT NOT NULL CHECK (category IN (
    'chalisa', 'stotram', 'suktam', 'aarti', 'mantra', 'upanishads',
    'bhagavad_gita', 'ramayana', 'mahabharata', 'vrat_katha', 'puja_vidhi',
    'festival', 'other'
  )),
  deity TEXT,
  original_language TEXT NOT NULL,
  primary_script TEXT NOT NULL DEFAULT 'Devanagari',
  summary TEXT,
  source_id UUID REFERENCES content_sources(id) ON DELETE SET NULL,
  copyright_info TEXT NOT NULL DEFAULT 'Public Domain / Traditional Heritage',
  verification_status TEXT NOT NULL DEFAULT 'draft' CHECK (verification_status IN (
    'draft', 'pending_review', 'verified', 'published', 'archived', 'rejected'
  )),
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN (
    'draft', 'published', 'archived'
  )),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  recommended_time TEXT CHECK (recommended_time IN ('pratah', 'sandhya', 'night', 'anytime')),
  recommended_weekday INTEGER CHECK (recommended_weekday BETWEEN 0 AND 6),
  duration_minutes INTEGER NOT NULL DEFAULT 5,
  content_version INTEGER NOT NULL DEFAULT 1,
  version INTEGER NOT NULL DEFAULT 1,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Scripture Versions (immutable historical snapshots)
CREATE TABLE IF NOT EXISTS scripture_versions (
  id UUID PRIMARY KEY,
  scripture_id UUID NOT NULL REFERENCES scriptures(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  snapshot JSONB NOT NULL,
  change_summary TEXT,
  changed_by_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (scripture_id, version_number)
);

-- 14. Scripture Verses
CREATE TABLE IF NOT EXISTS scripture_verses (
  id UUID PRIMARY KEY,
  scripture_id UUID NOT NULL REFERENCES scriptures(id) ON DELETE CASCADE,
  verse_number INTEGER NOT NULL,
  section_title TEXT,
  original_text TEXT NOT NULL,
  meter TEXT,
  audio_start_ms INTEGER,
  audio_end_ms INTEGER,
  provenance TEXT NOT NULL DEFAULT 'traditional_verified' CHECK (provenance IN ('traditional_verified', 'editorial_reviewed', 'ai_assisted')),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (scripture_id, verse_number)
);

-- 15. Translations
CREATE TABLE IF NOT EXISTS translations (
  id UUID PRIMARY KEY,
  verse_id UUID NOT NULL REFERENCES scripture_verses(id) ON DELETE CASCADE,
  language_code TEXT NOT NULL,
  word_by_word JSONB NOT NULL DEFAULT '[]'::jsonb,
  full_meaning TEXT NOT NULL,
  explanation TEXT,
  provenance TEXT NOT NULL DEFAULT 'traditional_verified' CHECK (provenance IN ('traditional_verified', 'editorial_reviewed', 'ai_assisted')),
  source_id UUID REFERENCES content_sources(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (verse_id, language_code)
);

-- 16. Transliterations
CREATE TABLE IF NOT EXISTS transliterations (
  id UUID PRIMARY KEY,
  verse_id UUID NOT NULL REFERENCES scripture_verses(id) ON DELETE CASCADE,
  script_code TEXT NOT NULL,
  transliterated_text TEXT NOT NULL,
  standard TEXT NOT NULL DEFAULT 'IAST',
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (verse_id, script_code)
);

-- 17. Content Verification Records
CREATE TABLE IF NOT EXISTS content_verification_records (
  id UUID PRIMARY KEY,
  scripture_id UUID NOT NULL REFERENCES scriptures(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  reviewer_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. Audio Assets
CREATE TABLE IF NOT EXISTS audio_assets (
  id UUID PRIMARY KEY,
  scripture_id UUID NOT NULL REFERENCES scriptures(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  artist_or_reciter TEXT,
  audio_url TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  license_type TEXT NOT NULL DEFAULT 'Public Domain / TTS Fallback',
  attribution TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. Playlists
CREATE TABLE IF NOT EXISTS playlists (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  client_id TEXT,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  collection_type TEXT NOT NULL DEFAULT 'custom' CHECK (collection_type IN (
    'pratah', 'sandhya', 'night', 'weekday', 'festival', 'custom'
  )),
  weekday INTEGER CHECK (weekday BETWEEN 0 AND 6),
  is_favourite BOOLEAN NOT NULL DEFAULT FALSE,
  is_system_default BOOLEAN NOT NULL DEFAULT FALSE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. Playlist Items
CREATE TABLE IF NOT EXISTS playlist_items (
  id UUID PRIMARY KEY,
  playlist_id UUID NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  scripture_id UUID REFERENCES scriptures(id) ON DELETE SET NULL,
  scripture_slug TEXT NOT NULL,
  title_snapshot TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  repeat_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. Routines
CREATE TABLE IF NOT EXISTS routines (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  client_id TEXT,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  schedule_type TEXT NOT NULL DEFAULT 'daily' CHECK (schedule_type IN ('daily', 'weekday', 'weekly', 'festival', 'custom')),
  scheduled_time TEXT,
  days_of_week JSONB NOT NULL DEFAULT '[0,1,2,3,4,5,6]'::jsonb,
  estimated_minutes INTEGER NOT NULL DEFAULT 15,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. Routine Steps
CREATE TABLE IF NOT EXISTS routine_steps (
  id UUID PRIMARY KEY,
  routine_id UUID NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  step_type TEXT NOT NULL DEFAULT 'scripture' CHECK (step_type IN ('scripture', 'japamala', 'meditation', 'aarti', 'custom')),
  title TEXT NOT NULL,
  scripture_id UUID REFERENCES scriptures(id) ON DELETE SET NULL,
  scripture_slug TEXT,
  duration_minutes INTEGER NOT NULL DEFAULT 5,
  notes TEXT,
  completed_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 23. Routine Completions
CREATE TABLE IF NOT EXISTS routine_completions (
  id UUID PRIMARY KEY,
  routine_id UUID NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  completed_date TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (routine_id, user_id, completed_date)
);

-- 24. Bookmarks
CREATE TABLE IF NOT EXISTS bookmarks (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scripture_id UUID REFERENCES scriptures(id) ON DELETE SET NULL,
  scripture_slug TEXT NOT NULL,
  verse_number INTEGER,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, scripture_slug, verse_number)
);

-- 25. Reading History
CREATE TABLE IF NOT EXISTS reading_history (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scripture_id UUID REFERENCES scriptures(id) ON DELETE SET NULL,
  scripture_slug TEXT NOT NULL,
  last_verse_number INTEGER NOT NULL DEFAULT 1,
  read_count INTEGER NOT NULL DEFAULT 1,
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, scripture_slug)
);

-- 26. Japamala Sessions
CREATE TABLE IF NOT EXISTS japamala_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_session_id TEXT,
  mantra_name TEXT NOT NULL DEFAULT 'Om Namah Shivaya',
  bead_count INTEGER NOT NULL DEFAULT 0 CHECK (bead_count >= 0),
  completed_malas INTEGER NOT NULL DEFAULT 0 CHECK (completed_malas >= 0),
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  session_date TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, client_session_id)
);

-- 27. Japamala Goals
CREATE TABLE IF NOT EXISTS japamala_goals (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  daily_malas INTEGER NOT NULL DEFAULT 1,
  preferred_mantra TEXT NOT NULL DEFAULT 'Om Namah Shivaya',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 28. Reminders
CREATE TABLE IF NOT EXISTS reminders (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  scripture_slug TEXT,
  routine_id UUID REFERENCES routines(id) ON DELETE SET NULL,
  time_of_day TEXT NOT NULL,
  days_of_week JSONB NOT NULL DEFAULT '[0,1,2,3,4,5,6]'::jsonb,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'cancelled', 'failed')),
  last_delivery_status TEXT,
  last_delivery_error TEXT,
  last_triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 29. Festivals
CREATE TABLE IF NOT EXISTS festivals (
  id UUID PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  festival_date TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'festival' CHECK (category IN ('festival', 'ekadashi', 'pradosh', 'sankashti', 'purnima', 'amavasya', 'vrat', 'jayanti')),
  deity TEXT,
  tithi_name TEXT,
  description TEXT NOT NULL,
  observance_notes TEXT,
  regional_variations TEXT,
  recommended_scripture_slugs JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_info TEXT NOT NULL DEFAULT 'Drik Siddhanta / Traditional Panchang',
  publication_status TEXT NOT NULL DEFAULT 'published' CHECK (publication_status IN ('draft', 'published', 'archived')),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 30. Panchang Records (admin overrides / cached calculations)
CREATE TABLE IF NOT EXISTS panchang_records (
  id UUID PRIMARY KEY,
  record_date TEXT NOT NULL,
  city TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  timezone TEXT NOT NULL,
  tithi TEXT NOT NULL,
  nakshatra TEXT NOT NULL,
  yoga TEXT NOT NULL,
  karana TEXT NOT NULL,
  sunrise TEXT NOT NULL,
  sunset TEXT NOT NULL,
  rahu_kaal TEXT NOT NULL,
  abhijit_muhurat TEXT NOT NULL,
  paksha TEXT NOT NULL,
  special_observances JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_info TEXT NOT NULL DEFAULT 'Meeus Astronomical + Lahiri Ayanamsa',
  is_admin_override BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (record_date, city)
);

-- 31. Puja Guides
CREATE TABLE IF NOT EXISTS puja_guides (
  id UUID PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  deity TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 45,
  difficulty TEXT NOT NULL DEFAULT 'beginner' CHECK (difficulty IN ('beginner', 'intermediate', 'traditional')),
  overview TEXT NOT NULL,
  preparation TEXT NOT NULL,
  samagri JSONB NOT NULL DEFAULT '[]'::jsonb,
  regional_variations TEXT,
  completion_checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_info TEXT NOT NULL DEFAULT 'Traditional Smarta / Puranic Vidhi',
  publication_status TEXT NOT NULL DEFAULT 'published' CHECK (publication_status IN ('draft', 'published', 'archived')),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 32. Puja Steps
CREATE TABLE IF NOT EXISTS puja_steps (
  id UUID PRIMARY KEY,
  puja_id UUID NOT NULL REFERENCES puja_guides(id) ON DELETE CASCADE,
  step_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  instruction TEXT NOT NULL,
  mantra_text TEXT,
  mantra_transliteration TEXT,
  mantra_meaning TEXT,
  duration_minutes INTEGER NOT NULL DEFAULT 3,
  UNIQUE (puja_id, step_number)
);

-- 33. AI Conversations
CREATE TABLE IF NOT EXISTS ai_conversations (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  title TEXT NOT NULL DEFAULT 'New Conversation',
  provider TEXT,
  model TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'flagged', 'archived', 'error')),
  flag_reason TEXT,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  message_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 34. AI Messages
CREATE TABLE IF NOT EXISTS ai_messages (
  id UUID PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'tool', 'system')),
  content TEXT NOT NULL,
  provider TEXT,
  model TEXT,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 35. AI Tool Executions
CREATE TABLE IF NOT EXISTS ai_tool_executions (
  id UUID PRIMARY KEY,
  conversation_id UUID REFERENCES ai_conversations(id) ON DELETE SET NULL,
  message_id UUID REFERENCES ai_messages(id) ON DELETE SET NULL,
  mcp_server TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  arguments JSONB NOT NULL DEFAULT '{}'::jsonb,
  result_summary JSONB,
  status TEXT NOT NULL CHECK (status IN ('pending_confirmation', 'success', 'denied', 'error', 'timeout')),
  duration_ms INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 36. MCP Server Registry
CREATE TABLE IF NOT EXISTS mcp_server_registry (
  id UUID PRIMARY KEY,
  domain TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  timeout_ms INTEGER NOT NULL DEFAULT 10000,
  rate_limit_per_min INTEGER NOT NULL DEFAULT 60,
  disabled_tools JSONB NOT NULL DEFAULT '[]'::jsonb,
  health_status TEXT NOT NULL DEFAULT 'healthy' CHECK (health_status IN ('healthy', 'degraded', 'disabled')),
  last_health_check_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 37. MCP Execution Logs
CREATE TABLE IF NOT EXISTS mcp_execution_logs (
  id UUID PRIMARY KEY,
  server_domain TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('guest', 'user', 'admin', 'system')),
  actor_id TEXT,
  correlation_id TEXT,
  idempotency_key TEXT,
  status TEXT NOT NULL CHECK (status IN ('success', 'denied', 'validation_error', 'timeout', 'error')),
  duration_ms INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 38. Bulk Jobs
CREATE TABLE IF NOT EXISTS bulk_jobs (
  id UUID PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  operation_type TEXT NOT NULL CHECK (operation_type IN (
    'bulk_create', 'bulk_update', 'bulk_delete', 'bulk_archive', 'bulk_restore',
    'bulk_publish', 'bulk_unpublish', 'bulk_category', 'bulk_status',
    'bulk_language', 'bulk_metadata', 'bulk_import', 'bulk_export'
  )),
  target_entity TEXT NOT NULL,
  initiated_by_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  approved_by_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending', 'validating', 'awaiting_approval', 'running', 'paused',
    'cancelling', 'cancelled', 'partially_completed', 'completed', 'failed'
  )),
  chunk_size INTEGER NOT NULL DEFAULT 50,
  total_count INTEGER NOT NULL DEFAULT 0,
  processed_count INTEGER NOT NULL DEFAULT 0,
  succeeded_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  last_checkpoint_offset INTEGER NOT NULL DEFAULT 0,
  selection_spec JSONB NOT NULL DEFAULT '{}'::jsonb,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  export_data TEXT,
  export_format TEXT,
  export_expires_at TIMESTAMPTZ,
  error_summary TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 39. Bulk Job Items
CREATE TABLE IF NOT EXISTS bulk_job_items (
  id UUID PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES bulk_jobs(id) ON DELETE CASCADE,
  item_index INTEGER NOT NULL,
  target_record_id TEXT,
  input_payload JSONB,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed', 'skipped')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  processed_at TIMESTAMPTZ,
  UNIQUE (job_id, item_index)
);

-- 40. Bulk Job Failures (dead-letter records)
CREATE TABLE IF NOT EXISTS bulk_job_failures (
  id UUID PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES bulk_jobs(id) ON DELETE CASCADE,
  item_id UUID REFERENCES bulk_job_items(id) ON DELETE CASCADE,
  target_record_id TEXT,
  error_code TEXT NOT NULL,
  error_message TEXT NOT NULL,
  raw_payload JSONB,
  is_retryable BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 41. Audit Logs (immutable via trigger below)
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('admin', 'user', 'system', 'guest')),
  actor_id TEXT,
  actor_email TEXT,
  action TEXT NOT NULL,
  target_entity TEXT NOT NULL,
  target_id TEXT,
  result TEXT NOT NULL CHECK (result IN ('success', 'denied', 'failure', 'conflict')),
  reason TEXT,
  bulk_job_id UUID,
  correlation_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 42. Platform Settings
CREATE TABLE IF NOT EXISTS platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  description TEXT,
  updated_by_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- Performance Indexes
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_scriptures_category_status ON scriptures(category, publication_status, verification_status);
CREATE INDEX IF NOT EXISTS idx_scriptures_deity ON scriptures(deity);
CREATE INDEX IF NOT EXISTS idx_scriptures_updated ON scriptures(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_scripture_verses_scripture ON scripture_verses(scripture_id, verse_number);
CREATE INDEX IF NOT EXISTS idx_translations_verse ON translations(verse_id, language_code);
CREATE INDEX IF NOT EXISTS idx_transliterations_verse ON transliterations(verse_id, script_code);
CREATE INDEX IF NOT EXISTS idx_playlists_user ON playlists(user_id);
CREATE INDEX IF NOT EXISTS idx_playlist_items_playlist ON playlist_items(playlist_id, position);
CREATE INDEX IF NOT EXISTS idx_routines_user ON routines(user_id);
CREATE INDEX IF NOT EXISTS idx_routine_steps_routine ON routine_steps(routine_id, position);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON bookmarks(user_id);
CREATE INDEX IF NOT EXISTS idx_reading_history_user ON reading_history(user_id, last_read_at DESC);
CREATE INDEX IF NOT EXISTS idx_japamala_sessions_user_date ON japamala_sessions(user_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminders(user_id, status);
CREATE INDEX IF NOT EXISTS idx_festivals_date ON festivals(festival_date);
CREATE INDEX IF NOT EXISTS idx_panchang_date_city ON panchang_records(record_date, city);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_user ON ai_conversations(user_id, last_activity_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_status ON ai_conversations(status, last_activity_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON ai_messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_ai_tool_executions_conv ON ai_tool_executions(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mcp_logs_domain ON mcp_execution_logs(server_domain, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mcp_logs_status ON mcp_execution_logs(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bulk_jobs_status ON bulk_jobs(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bulk_job_items_job_status ON bulk_job_items(job_id, status, item_index);
CREATE INDEX IF NOT EXISTS idx_bulk_job_failures_job ON bulk_job_failures(job_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action, target_entity);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_id, created_at DESC);

-- ==============================================================================
-- Immutability Trigger for Audit Logs (blocks UPDATE and DELETE)
-- ==============================================================================
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs table is append-only and immutable';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();
