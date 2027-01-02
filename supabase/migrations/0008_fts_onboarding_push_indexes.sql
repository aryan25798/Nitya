-- ==============================================================================
-- NityaDham Ecosystem — Migration 0008: FTS, Onboarding, Web Push & Notifications
-- 1. First-run sanctuary onboarding preferences on user_profiles
-- 2. Web Push subscriptions & persistent in-app user notifications
-- 3. Reminder delivery timestamp
-- 4. Built-in PostgreSQL Full-Text Search GIN indexes (Supabase + PGlite safe)
-- 5. Optional pg_trgm extension & fuzzy trigram indexes (Supabase PostgreSQL)
-- ==============================================================================

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS ishta_devata TEXT;

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS panchang_tradition TEXT NOT NULL DEFAULT 'purnimanta';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'user_profiles_panchang_tradition_check'
  ) THEN
    ALTER TABLE user_profiles
      ADD CONSTRAINT user_profiles_panchang_tradition_check
      CHECK (panchang_tradition IN ('purnimanta', 'amanta'));
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE;

-- Existing accounts are marked onboarded so they are not interrupted unexpectedly
UPDATE user_profiles SET onboarding_completed = TRUE WHERE onboarding_completed = FALSE;

-- Web Push Subscriptions (RFC 8292 VAPID)
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_active
  ON push_subscriptions (user_id, is_active);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Persistent In-App Reminder Notifications
CREATE TABLE IF NOT EXISTS user_notifications (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reminder_id UUID REFERENCES reminders(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  href TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_created
  ON user_notifications (user_id, created_at DESC);

ALTER TABLE user_notifications ENABLE ROW LEVEL SECURITY;

-- Reminder last delivery timestamp
ALTER TABLE reminders
  ADD COLUMN IF NOT EXISTS last_delivered_at TIMESTAMPTZ;

-- Built-in PostgreSQL Full-Text Search GIN indexes (works in both Supabase & PGlite)
CREATE INDEX IF NOT EXISTS idx_scriptures_fts_gin
  ON scriptures
  USING gin (to_tsvector('simple', COALESCE(title, '') || ' ' || COALESCE(subtitle, '') || ' ' || COALESCE(deity, '') || ' ' || COALESCE(summary, '')));

CREATE INDEX IF NOT EXISTS idx_verses_fts_gin
  ON scripture_verses
  USING gin (to_tsvector('simple', COALESCE(original_text, '') || ' ' || COALESCE(section_title, '')));

CREATE INDEX IF NOT EXISTS idx_translations_fts_gin
  ON translations
  USING gin (to_tsvector('simple', COALESCE(full_meaning, '')));

CREATE INDEX IF NOT EXISTS idx_transliterations_fts_gin
  ON transliterations
  USING gin (to_tsvector('simple', COALESCE(transliterated_text, '')));

-- Optional pg_trgm extension for fuzzy trigram similarity on Supabase PostgreSQL
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
  CREATE INDEX IF NOT EXISTS idx_scriptures_title_trgm ON scriptures USING gin (title gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS idx_verses_text_trgm ON scripture_verses USING gin (original_text gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS idx_translations_meaning_trgm ON translations USING gin (full_meaning gin_trgm_ops);
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;
