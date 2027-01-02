import { loadLocalEnv } from '../src/lib/db/load-env';
import { getDb } from '../src/lib/db/client';
import { runMigrations } from '../src/lib/db/migrate';
import { hashPassword, newId } from '../src/lib/security/password';
import { ALL_PERMISSIONS, ROLE_PERMISSION_MAP } from '../src/lib/security/rbac';
import { VERIFIED_SCRIPTURES } from '../src/data/verified-scriptures';
import { VERIFIED_PUJAS } from '../src/data/verified-pujas';
import { VERIFIED_FESTIVALS } from '../src/data/verified-festivals';

loadLocalEnv();

const ROLES = [
  { name: 'superadmin', displayName: 'Superadmin', description: 'Complete administrative control over the platform' },
  { name: 'content_admin', displayName: 'Content Administrator', description: 'Manages scriptures, translations, pujas, and festivals' },
  { name: 'user_support_admin', displayName: 'User Support Administrator', description: 'Handles user account support and reminder inquiries' },
  { name: 'ai_ops_admin', displayName: 'AI Operations Administrator', description: 'Monitors AI providers, conversations, and MCP registry' },
  { name: 'read_only_auditor', displayName: 'Read-Only Auditor', description: 'Views authorized reports and immutable audit logs' },
];

const MCP_SERVERS = [
  { domain: 'scripture', displayName: 'Scripture MCP', description: 'Verified scripture search, verses, translations, transliterations, and source metadata' },
  { domain: 'personal_library', displayName: 'Personal Library MCP', description: 'Authenticated user playlists, saved prayers, and daily routines' },
  { domain: 'panchang', displayName: 'Panchang MCP', description: 'Daily astronomical Panchang, tithi, nakshatra, festivals, and observances' },
  { domain: 'japamala', displayName: 'Japamala MCP', description: '108-bead Japamala session recording, history, and daily goals' },
  { domain: 'puja', displayName: 'Puja MCP', description: 'Guided Puja Vidhi search, samagri checklists, steps, and verified mantras' },
  { domain: 'reminder', displayName: 'Reminder MCP', description: 'Daily devotional reminders creation, listing, update, and cancellation' },
];

async function main() {
  const db = getDb();
  console.log(`[db:seed] Running migrations on ${db.driver}...`);
  await runMigrations(db, db.driver === 'postgres');

  // 1. Seed permissions
  const permIdMap = new Map<string, string>();
  for (const p of ALL_PERMISSIONS) {
    const existing = await db.query<{ id: string }>('SELECT id FROM admin_permissions WHERE code = $1', [p.code]);
    if (existing.rows[0]) {
      permIdMap.set(p.code, existing.rows[0].id);
    } else {
      const id = newId();
      await db.query(
        'INSERT INTO admin_permissions (id, code, category, description) VALUES ($1,$2,$3,$4)',
        [id, p.code, p.category, p.description]
      );
      permIdMap.set(p.code, id);
    }
  }

  // 2. Seed roles and role-permissions
  const roleIdMap = new Map<string, string>();
  for (const r of ROLES) {
    const existing = await db.query<{ id: string }>('SELECT id FROM admin_roles WHERE name = $1', [r.name]);
    let roleId: string;
    if (existing.rows[0]) {
      roleId = existing.rows[0].id;
    } else {
      roleId = newId();
      await db.query(
        'INSERT INTO admin_roles (id, name, display_name, description, is_system) VALUES ($1,$2,$3,$4,TRUE)',
        [roleId, r.name, r.displayName, r.description]
      );
    }
    roleIdMap.set(r.name, roleId);

    const codes = ROLE_PERMISSION_MAP[r.name] ?? [];
    for (const code of codes) {
      const pid = permIdMap.get(code);
      if (!pid) continue;
      await db.query(
        'INSERT INTO admin_role_permissions (role_id, permission_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [roleId, pid]
      );
    }
  }

  // 3. Seed admin accounts (idempotent)
  const superadminEmail = (process.env.SEED_SUPERADMIN_EMAIL || 'admin').trim();
  const superadminPassword = process.env.SEED_SUPERADMIN_PASSWORD || 'admin@123';
  const defaultAdminPassword = process.env.SEED_DEFAULT_ADMIN_PASSWORD || 'ChangeMe!Admin2027';

  const adminSeeds = [
    { email: superadminEmail, password: superadminPassword, displayName: 'Chief Superadmin', role: 'superadmin' },
    { email: 'content@nityadham.org', password: defaultAdminPassword, displayName: 'Content Administrator', role: 'content_admin' },
    { email: 'support@nityadham.org', password: defaultAdminPassword, displayName: 'Support Administrator', role: 'user_support_admin' },
    { email: 'aiops@nityadham.org', password: defaultAdminPassword, displayName: 'AI Operations Admin', role: 'ai_ops_admin' },
    { email: 'auditor@nityadham.org', password: defaultAdminPassword, displayName: 'Security Auditor', role: 'read_only_auditor' },
  ];

  for (const a of adminSeeds) {
    const exists = await db.query<{ id: string }>('SELECT id FROM admin_users WHERE LOWER(email) = LOWER($1)', [a.email]);
    if (!exists.rows[0]) {
      await db.query(
        `INSERT INTO admin_users (id, email, password_hash, display_name, role_id, status)
         VALUES ($1,$2,$3,$4,$5,'active')`,
        [newId(), a.email, hashPassword(a.password), a.displayName, roleIdMap.get(a.role)!]
      );
    } else if (a.role === 'superadmin') {
      await db.query(
        `UPDATE admin_users SET password_hash = $1, role_id = $2, status = 'active', updated_at = NOW() WHERE id = $3`,
        [hashPassword(a.password), roleIdMap.get(a.role)!, exists.rows[0].id]
      );
    }
  }

  // 4. Seed content sources & verified scriptures
  for (const s of VERIFIED_SCRIPTURES) {
    const srcRes = await db.query<{ id: string }>('SELECT id FROM content_sources WHERE name = $1', [s.sourceName]);
    let sourceId = srcRes.rows[0]?.id;
    if (!sourceId) {
      sourceId = newId();
      await db.query(
        `INSERT INTO content_sources (id, name, author_or_lineage, license_type, verified_by_scholar)
         VALUES ($1,$2,$3,$4,$5)`,
        [sourceId, s.sourceName, s.sourceAuthor, 'Public Domain', 'NityaDham Editorial Verification']
      );
    }

    const scRes = await db.query<{ id: string }>('SELECT id FROM scriptures WHERE slug = $1', [s.slug]);
    let scriptureId = scRes.rows[0]?.id;
    if (!scriptureId) {
      scriptureId = newId();
      await db.query(
        `INSERT INTO scriptures (
          id, slug, title, subtitle, category, deity, original_language, primary_script,
          summary, source_id, copyright_info, verification_status, publication_status,
          is_featured, recommended_time, recommended_weekday, duration_minutes, tags
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'published','published',$12,$13,$14,$15,$16::jsonb)`,
        [
          scriptureId,
          s.slug,
          s.title,
          s.subtitle,
          s.category,
          s.deity,
          s.originalLanguage,
          s.primaryScript,
          s.summary,
          sourceId,
          s.copyrightInfo,
          s.isFeatured,
          s.recommendedTime,
          s.recommendedWeekday ?? null,
          s.durationMinutes,
          JSON.stringify(s.tags),
        ]
      );

      await db.query(
        `INSERT INTO audio_assets (id, scripture_id, title, artist_or_reciter, audio_url, license_type, attribution)
         VALUES ($1,$2,$3,$4,NULL,$5,$6)`,
        [
          newId(),
          scriptureId,
          `${s.title} — Guided Recitation (Browser TTS)`,
          'NityaDham TTS Fallback',
          'Browser Web Speech API Fallback (Licensed audio can be attached in Superadmin)',
          s.sourceName,
        ]
      );
    }

    // Always upsert verses, transliterations, and meanings idempotently so newly expanded texts sync cleanly
    for (const v of s.verses) {
      const verseId = newId();
      const vUp = await db.query<{ id: string }>(
        `INSERT INTO scripture_verses (
          id, scripture_id, verse_number, section_title, original_text, meter, provenance
        ) VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT (scripture_id, verse_number) DO UPDATE SET
          section_title = EXCLUDED.section_title,
          original_text = EXCLUDED.original_text,
          meter = EXCLUDED.meter,
          provenance = EXCLUDED.provenance,
          updated_at = NOW()
        RETURNING id`,
        [verseId, scriptureId, v.verseNumber, v.sectionTitle ?? null, v.originalText, v.meter ?? null, v.provenance]
      );
      const actualVerseId = vUp.rows[0]!.id;
      await db.query(
        `INSERT INTO transliterations (id, verse_id, script_code, transliterated_text, standard, is_verified)
         VALUES ($1,$2,'IAST',$3,'IAST',TRUE)
         ON CONFLICT (verse_id, script_code) DO UPDATE SET transliterated_text = EXCLUDED.transliterated_text, updated_at = NOW()`,
        [newId(), actualVerseId, v.iast]
      );
      await db.query(
        `INSERT INTO translations (id, verse_id, language_code, word_by_word, full_meaning, explanation, provenance, source_id)
         VALUES ($1,$2,'en',$3::jsonb,$4,$5,$6,$7)
         ON CONFLICT (verse_id, language_code) DO UPDATE SET
           word_by_word = EXCLUDED.word_by_word,
           full_meaning = EXCLUDED.full_meaning,
           explanation = EXCLUDED.explanation,
           provenance = EXCLUDED.provenance,
           updated_at = NOW()`,
        [newId(), actualVerseId, JSON.stringify(v.wordByWord), v.fullMeaningEn, v.explanation ?? null, v.provenance, sourceId]
      );
      await db.query(
        `INSERT INTO translations (id, verse_id, language_code, word_by_word, full_meaning, explanation, provenance, source_id)
         VALUES ($1,$2,'hi',$3::jsonb,$4,$5,$6,$7)
         ON CONFLICT (verse_id, language_code) DO UPDATE SET
           word_by_word = EXCLUDED.word_by_word,
           full_meaning = EXCLUDED.full_meaning,
           explanation = EXCLUDED.explanation,
           provenance = EXCLUDED.provenance,
           updated_at = NOW()`,
        [newId(), actualVerseId, JSON.stringify(v.wordByWord), v.fullMeaningHi, v.explanation ?? null, v.provenance, sourceId]
      );
    }
  }

  // 5. Seed guided pujas
  for (const p of VERIFIED_PUJAS) {
    const exists = await db.query<{ id: string }>('SELECT id FROM puja_guides WHERE slug = $1', [p.slug]);
    if (!exists.rows[0]) {
      const pujaId = newId();
      await db.query(
        `INSERT INTO puja_guides (
          id, slug, title, deity, duration_minutes, difficulty, overview, preparation,
          samagri, regional_variations, completion_checklist, source_info, publication_status
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11::jsonb,$12,'published')`,
        [
          pujaId,
          p.slug,
          p.title,
          p.deity,
          p.durationMinutes,
          p.difficulty,
          p.overview,
          p.preparation,
          JSON.stringify(p.samagri),
          p.regionalVariations,
          JSON.stringify(p.completionChecklist),
          p.sourceInfo,
        ]
      );

      for (const st of p.steps) {
        await db.query(
          `INSERT INTO puja_steps (
            id, puja_id, step_number, title, instruction, mantra_text,
            mantra_transliteration, mantra_meaning, duration_minutes
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            newId(),
            pujaId,
            st.stepNumber,
            st.title,
            st.instruction,
            st.mantraText ?? null,
            st.mantraTransliteration ?? null,
            st.mantraMeaning ?? null,
            st.durationMinutes,
          ]
        );
      }
    }
  }

  // 6. Seed festivals
  for (const f of VERIFIED_FESTIVALS) {
    await db.query(
      `INSERT INTO festivals (
        id, slug, name, festival_date, category, deity, tithi_name, description,
        observance_notes, regional_variations, recommended_scripture_slugs, publication_status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,'published')
      ON CONFLICT (slug) DO NOTHING`,
      [
        newId(),
        f.slug,
        f.name,
        f.festivalDate,
        f.category,
        f.deity,
        f.tithiName,
        f.description,
        f.observanceNotes,
        f.regionalVariations,
        JSON.stringify(f.recommendedScriptureSlugs),
      ]
    );
  }

  // 7. Seed MCP Server Registry
  for (const m of MCP_SERVERS) {
    await db.query(
      `INSERT INTO mcp_server_registry (id, domain, display_name, description, is_enabled, health_status, last_health_check_at)
       VALUES ($1,$2,$3,$4,TRUE,'healthy',NOW())
       ON CONFLICT (domain) DO NOTHING`,
      [newId(), m.domain, m.displayName, m.description]
    );
  }

  // 8. Seed Platform Settings
  const defaultSettings = [
    { key: 'ai.active_provider', value: process.env.AI_PROVIDER || 'none', category: 'ai', description: 'Active AI provider (openai, gemini, or none)' },
    { key: 'ai.openai_model', value: process.env.OPENAI_MODEL || 'gpt-4o-mini', category: 'ai', description: 'Configured OpenAI model' },
    { key: 'ai.gemini_model', value: process.env.GEMINI_MODEL || 'gemini-2.0-flash', category: 'ai', description: 'Configured Gemini model' },
    { key: 'ai.fallback_enabled', value: process.env.AI_FALLBACK_ENABLED === 'true', category: 'ai', description: 'Explicit cross-provider fallback toggle' },
    { key: 'ai.daily_request_limit', value: Number(process.env.AI_DAILY_REQUEST_LIMIT_PER_USER || 50), category: 'limits', description: 'Per-user daily AI requests' },
    { key: 'retention.audit_days', value: 365, category: 'retention', description: 'Minimum audit log retention in days' },
    { key: 'retention.conversation_days', value: 90, category: 'retention', description: 'AI conversation retention policy in days' },
    { key: 'bulk.default_chunk_size', value: 50, category: 'bulk', description: 'Default bulk job chunk size' },
    { key: 'bulk.dual_approval_threshold', value: 500, category: 'bulk', description: 'Threshold above which destructive bulk deletes require second admin approval' },
  ];

  for (const st of defaultSettings) {
    await db.query(
      `INSERT INTO platform_settings (key, value, category, description)
       VALUES ($1, $2::jsonb, $3, $4)
       ON CONFLICT (key) DO NOTHING`,
      [st.key, JSON.stringify(st.value), st.category, st.description]
    );
  }

  // 9. Opt-in synthetic verified devotee for isolated E2E/CI testing only (never runs on live Supabase unless explicitly set)
  if (process.env.SEED_E2E_USER === 'true') {
    const e2eEmail = (process.env.E2E_DEVOTEE_EMAIL || 'e2e-verified@nityadham.local').toLowerCase();
    const e2ePassword = process.env.E2E_DEVOTEE_PASSWORD || 'VerifiedE2E!2027';
    const e2eHash = hashPassword(e2ePassword);
    const existing = await db.query<{ id: string }>('SELECT id FROM users WHERE email = $1', [e2eEmail]);
    if (!existing.rows[0]) {
      const uid = newId();
      await db.query(
        `INSERT INTO users (id, email, password_hash, status, email_verified, auth_provider)
         VALUES ($1, $2, $3, 'active', TRUE, 'email')`,
        [uid, e2eEmail, e2eHash]
      );
      await db.query(
        `INSERT INTO user_profiles (user_id, display_name, onboarding_completed) VALUES ($1, $2, TRUE) ON CONFLICT (user_id) DO UPDATE SET onboarding_completed = TRUE`,
        [uid, 'E2E Devotee']
      );
    } else {
      await db.query(
        `UPDATE users SET status = 'active', email_verified = TRUE, password_hash = $2 WHERE email = $1`,
        [e2eEmail, e2eHash]
      );
    }
    console.log('[db:seed] Seeded opt-in synthetic verified E2E user:', e2eEmail);
  }

  const counts = await db.query<{
    scriptures: string;
    verses: string;
    pujas: string;
    festivals: string;
    admins: string;
    permissions: string;
    mcp_servers: string;
  }>(`
    SELECT
      (SELECT COUNT(*) FROM scriptures) AS scriptures,
      (SELECT COUNT(*) FROM scripture_verses) AS verses,
      (SELECT COUNT(*) FROM puja_guides) AS pujas,
      (SELECT COUNT(*) FROM festivals) AS festivals,
      (SELECT COUNT(*) FROM admin_users) AS admins,
      (SELECT COUNT(*) FROM admin_permissions) AS permissions,
      (SELECT COUNT(*) FROM mcp_server_registry) AS mcp_servers
  `);

  console.log('[db:seed] Seed complete:', counts.rows[0]);
  await db.close();
}

main().catch((err) => {
  console.error('[db:seed] Failed:', err);
  process.exit(1);
});
