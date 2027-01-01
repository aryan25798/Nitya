-- ==============================================================================
-- NityaDham Ecosystem — Structured Personal Nitya Entries
-- Supports verified archive scriptures, attributed external scriptures/chapters,
-- clearly labelled AI-composed devotional prayers, and user-created entries.
-- Enforces deterministic duplicate prevention per user via normalized_key and
-- strict owner isolation (RLS enabled; backend enforces user_id scoping).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS nitya_entries (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  normalized_key TEXT NOT NULL,
  collection_name TEXT NOT NULL DEFAULT 'general',
  content_type TEXT NOT NULL CHECK (content_type IN ('scripture', 'prayer', 'mantra', 'stuti', 'chapter', 'reflection')),
  scripture_slug TEXT,
  original_text TEXT,
  transliteration TEXT,
  meaning TEXT,
  language_code TEXT NOT NULL DEFAULT 'en',
  source_name TEXT,
  source_url TEXT,
  attribution TEXT,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('verified_scripture', 'verified_traditional_prayer', 'external_attributed', 'ai_composed', 'user_created')),
  content_origin TEXT NOT NULL CHECK (content_origin IN ('archive', 'external_source', 'ai_composed', 'user_created')),
  chapter_or_section TEXT,
  chapters_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_user_created BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, normalized_key)
);

CREATE INDEX IF NOT EXISTS idx_nitya_entries_user_order
  ON nitya_entries (user_id, display_order ASC, created_at DESC);

ALTER TABLE nitya_entries ENABLE ROW LEVEL SECURITY;
