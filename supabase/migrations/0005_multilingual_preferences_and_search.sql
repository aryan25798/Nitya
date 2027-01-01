-- ==============================================================================
-- NityaDham Ecosystem — Migration 0005: Multilingual Preferences & Search Aliases
-- Supports: hi (Hindi), hinglish (Hinglish), en (English), sa (Sanskrit)
-- Safe & idempotent for both Supabase PostgreSQL 15+ and local PGlite
-- ==============================================================================

-- 1. Normalize any unexpected preferred_language values to 'en'
UPDATE user_profiles
SET preferred_language = 'en'
WHERE preferred_language IS NULL
   OR preferred_language NOT IN ('hi', 'hinglish', 'en', 'sa');

-- 2. Separate UI language, AI response language, and scripture translation language
ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS ai_language TEXT NOT NULL DEFAULT 'en';

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS translation_language TEXT NOT NULL DEFAULT 'en';

UPDATE user_profiles
SET ai_language = preferred_language
WHERE ai_language IS NULL OR ai_language NOT IN ('hi', 'hinglish', 'en', 'sa');

UPDATE user_profiles
SET translation_language = preferred_language
WHERE translation_language IS NULL OR translation_language NOT IN ('hi', 'hinglish', 'en', 'sa');

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_profiles_preferred_language_check'
  ) THEN
    ALTER TABLE user_profiles
      ADD CONSTRAINT user_profiles_preferred_language_check
      CHECK (preferred_language IN ('hi', 'hinglish', 'en', 'sa'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_profiles_ai_language_check'
  ) THEN
    ALTER TABLE user_profiles
      ADD CONSTRAINT user_profiles_ai_language_check
      CHECK (ai_language IN ('hi', 'hinglish', 'en', 'sa'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_profiles_translation_language_check'
  ) THEN
    ALTER TABLE user_profiles
      ADD CONSTRAINT user_profiles_translation_language_check
      CHECK (translation_language IN ('hi', 'hinglish', 'en', 'sa'));
  END IF;
END $$;

-- 3. Language preference on reminders and AI conversations
ALTER TABLE reminders
  ADD COLUMN IF NOT EXISTS language_code TEXT NOT NULL DEFAULT 'en';

ALTER TABLE ai_conversations
  ADD COLUMN IF NOT EXISTS language_code TEXT NOT NULL DEFAULT 'en';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'reminders_language_code_check'
  ) THEN
    ALTER TABLE reminders
      ADD CONSTRAINT reminders_language_code_check
      CHECK (language_code IN ('hi', 'hinglish', 'en', 'sa'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ai_conversations_language_code_check'
  ) THEN
    ALTER TABLE ai_conversations
      ADD CONSTRAINT ai_conversations_language_code_check
      CHECK (language_code IN ('hi', 'hinglish', 'en', 'sa'));
  END IF;
END $$;

-- 4. Multilingual search aliases (Devanagari Hindi, Sanskrit, Hinglish, Roman transliteration)
ALTER TABLE scriptures
  ADD COLUMN IF NOT EXISTS search_aliases JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE puja_guides
  ADD COLUMN IF NOT EXISTS search_aliases JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE festivals
  ADD COLUMN IF NOT EXISTS search_aliases JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Populate curated aliases for core scriptures (non-destructive)
UPDATE scriptures SET search_aliases = '["हनुमान चालीसा","हनुमच्चालीसा","hanuman","chalisa","bajrang bali","maruti","हनुमान"]'::jsonb
WHERE slug = 'hanuman-chalisa' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

UPDATE scriptures SET search_aliases = '["गायत्री मंत्र","गायत्री मन्त्र","gayatri","mantra","surya","savitr","सूर्य"]'::jsonb
WHERE slug = 'gayatri-mantra' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

UPDATE scriptures SET search_aliases = '["महामृत्युंजय मंत्र","महामृत्युञ्जय मन्त्र","mahamrityunjaya","shiva","shiv","शिव","मृत्युंजय"]'::jsonb
WHERE slug = 'mahamrityunjaya-mantra' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

UPDATE scriptures SET search_aliases = '["भगवद गीता","श्रीमद्भगवद्गीता","भक्तियोग","gita","bhagavad","krishna","कृष्ण","गीता"]'::jsonb
WHERE slug = 'bhagavad-gita-chapter-12' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

UPDATE scriptures SET search_aliases = '["गणेश स्तोत्रम्","गणपति","गणेश","ganesh","ganesha","ganpati","stotram","विघ्नहर्ता"]'::jsonb
WHERE slug = 'ganesh-stotram' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

UPDATE scriptures SET search_aliases = '["लिङ्गाष्टकम्","लिंगाष्टकम","शिव","lingashtakam","shiva","shiv","linga","stotram"]'::jsonb
WHERE slug = 'lingashtakam' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

UPDATE scriptures SET search_aliases = '["श्री सूक्तम्","श्रीसूक्त","लक्ष्मी","shri suktam","sri suktam","lakshmi","laxmi","suktam"]'::jsonb
WHERE slug = 'shri-suktam' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

UPDATE scriptures SET search_aliases = '["लक्ष्मी आरती","लक्ष्मी","आरती","lakshmi","laxmi","aarti","arti"]'::jsonb
WHERE slug = 'lakshmi-aarti' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

UPDATE scriptures SET search_aliases = '["ॐ जय जगदीश हरे","ओम जय जगदीश","आरती","vishnu","jagdish","aarti","arti","विष्णु"]'::jsonb
WHERE slug = 'om-jai-jagdish-hare' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

UPDATE scriptures SET search_aliases = '["राम रक्षा स्तोत्रम्","रामरक्षास्तोत्र","राम","ram","rama","raksha","stotram"]'::jsonb
WHERE slug = 'ram-raksha-stotram' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

-- Populate aliases for core puja guides
UPDATE puja_guides SET search_aliases = '["गणेश पूजा","गणपति पूजा","ganesh","ganesha","ganpati","puja","vidhi"]'::jsonb
WHERE slug = 'ganesh-puja' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

UPDATE puja_guides SET search_aliases = '["सत्यनारायण पूजा","सत्यनारायण कथा","satyanarayan","vishnu","puja","katha","vidhi"]'::jsonb
WHERE slug = 'satyanarayan-puja' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

UPDATE puja_guides SET search_aliases = '["रुद्राभिषेक","शिव पूजा","rudrabhishek","rudra","abhishek","shiva","shiv","puja","vidhi"]'::jsonb
WHERE slug = 'rudrabhishek' AND (search_aliases IS NULL OR search_aliases = '[]'::jsonb);

-- GIN indexes for fast multilingual alias lookup
CREATE INDEX IF NOT EXISTS idx_scriptures_search_aliases ON scriptures USING GIN (search_aliases);
CREATE INDEX IF NOT EXISTS idx_puja_guides_search_aliases ON puja_guides USING GIN (search_aliases);
CREATE INDEX IF NOT EXISTS idx_festivals_search_aliases ON festivals USING GIN (search_aliases);
