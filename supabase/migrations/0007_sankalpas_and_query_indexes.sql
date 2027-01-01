-- ==============================================================================
-- NityaDham Ecosystem — Migration 0007: Backend Sankalpas & Query Indexes
-- 1. Replaces localStorage-only Sankalpa vows with owner-isolated PostgreSQL table
-- 2. Adds targeted composite & partial indexes based on real listing/search queries
-- Safe & idempotent for both Supabase PostgreSQL 15+ and local PGlite
-- ==============================================================================

CREATE TABLE IF NOT EXISTS sankalpas (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_days INTEGER NOT NULL DEFAULT 21 CHECK (target_days IN (11, 21, 40, 108)),
  completed_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sankalpas_user_created
  ON sankalpas (user_id, created_at DESC);

ALTER TABLE sankalpas ENABLE ROW LEVEL SECURITY;

-- Targeted composite indexes matching real API ORDER BY / WHERE patterns
CREATE INDEX IF NOT EXISTS idx_scriptures_pub_featured_title
  ON scriptures (publication_status, is_featured DESC, title ASC);

CREATE INDEX IF NOT EXISTS idx_festivals_pub_date
  ON festivals (publication_status, festival_date ASC);

CREATE INDEX IF NOT EXISTS idx_puja_guides_pub_title
  ON puja_guides (publication_status, title ASC);

CREATE INDEX IF NOT EXISTS idx_users_status_created
  ON users (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity_result_created
  ON audit_logs (target_entity, result, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_nitya_entries_user_origin_order
  ON nitya_entries (user_id, content_origin, display_order ASC);

-- Partial index for the Superadmin AI-assisted translation review queue
CREATE INDEX IF NOT EXISTS idx_translations_ai_assisted
  ON translations (verse_id)
  WHERE provenance = 'ai_assisted';
