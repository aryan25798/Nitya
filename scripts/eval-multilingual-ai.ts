/**
 * Opt-in Live Multilingual AI Benchmark
 * Evaluates configured live AI provider(s) (OpenAI and/or Gemini) across hi, hinglish, en, and sa
 * using an ISOLATED in-memory PGlite database (never touches live Supabase!).
 *
 * Run: npm run eval:ai
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadLocalEnv } from '../src/lib/db/load-env';
import { createMemoryDb, getDb, setDbForTests } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { hashPassword, newId } from '@/lib/security/password';
import { runCompanionTurn } from '@/lib/ai/orchestrator';
import { VERIFIED_SCRIPTURES } from '../src/data/verified-scriptures';
import { VERIFIED_PUJAS } from '../src/data/verified-pujas';
import { VERIFIED_FESTIVALS } from '../src/data/verified-festivals';
import type { AppLanguage } from '@/lib/i18n/types';

interface EvalCase {
  id: string;
  language: AppLanguage;
  prompt: string;
}

const EVAL_CASES: EvalCase[] = [
  { id: 'hi-chalisa', language: 'hi', prompt: 'मुझे हनुमान चालीसा के पहले दोहे का अर्थ समझाइए।' },
  { id: 'hi-panchang', language: 'hi', prompt: 'आज का पंचांग और तिथि क्या है?' },
  { id: 'hgl-chalisa', language: 'hinglish', prompt: 'Mujhe Hanuman Chalisa ka meaning simple words mein samjhao.' },
  { id: 'hgl-festivals', language: 'hinglish', prompt: 'Aane wali Ekadashi aur festivals batao' },
  { id: 'en-gita', language: 'en', prompt: "Explain the meaning of Bhagavad Gita 12.1 and today's tithi." },
  { id: 'en-puja', language: 'en', prompt: 'Show me Rudrabhishek puja preparation' },
  { id: 'sa-chalisa', language: 'sa', prompt: 'हनुमच्चालीसायाः प्रथमदोहायाः अर्थं संस्कृतेन व्याख्याहि।' },
  { id: 'sa-panchang', language: 'sa', prompt: 'अद्यतनं पञ्चाङ्गं तिथिः च का?' },
];

const MCP_LEAK_RE = /MCP Tool|"toolName"|\bsearch_scriptures\b|\bget_scripture\b|\bget_translations\b|\bget_daily_panchang\b|\bget_upcoming_observances\b|\bsearch_puja_guides\b/i;
const HINDI_AUX_RE = /(?:^|[\s।,])(है|हैं|था|थी|थे|रहा|रही|रहे|सकते|सकता|सकती|करें|करते|करती|होगा|होगी|होंगे|किया|गया|गई)(?:[\s।,?!.]|$)/;

function gradeResponse(lang: AppLanguage, content: string) {
  const zeroMcpLeak = !MCP_LEAK_RE.test(content) && !/\{\s*"[a-z_]+":/i.test(content);
  const hasDevanagari = /[\u0900-\u097F]/.test(content);
  const devanagariCount = (content.match(/[\u0900-\u097F]/g) || []).length;
  const latinCount = (content.match(/[A-Za-z]/g) || []).length;

  let scriptMatch = true;
  if (lang === 'hi' || lang === 'sa') scriptMatch = hasDevanagari && devanagariCount >= latinCount * 0.4;
  if (lang === 'en' || lang === 'hinglish') scriptMatch = latinCount > 20;

  const sanskritDistinctFromHindi = lang !== 'sa' ? true : !HINDI_AUX_RE.test(content);

  return { zeroMcpLeak, scriptMatch, sanskritDistinctFromHindi, devanagariCount, latinCount };
}

async function seedEvalMemoryDb() {
  const mem = createMemoryDb();
  setDbForTests(mem);
  await runMigrations(mem, false);
  const db = getDb();

  const userId = newId();
  await db.query(
    `INSERT INTO users (id, email, password_hash, status, email_verified, auth_provider)
     VALUES ($1, 'eval@nityadham.local', $2, 'active', TRUE, 'email')`,
    [userId, hashPassword('EvalOnly!2027')]
  );
  await db.query(
    `INSERT INTO user_profiles (user_id, display_name, preferred_language, ai_language, translation_language)
     VALUES ($1, 'Eval Devotee', 'en', 'en', 'en')`,
    [userId]
  );

  for (const s of VERIFIED_SCRIPTURES) {
    const sId = newId();
    await db.query(
      `INSERT INTO scriptures (id, slug, title, subtitle, category, deity, original_language, primary_script, summary, verification_status, publication_status, is_featured, duration_minutes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'verified','published',$10,$11)`,
      [sId, s.slug, s.title, s.subtitle ?? null, s.category, s.deity ?? null, s.originalLanguage, s.primaryScript, s.summary ?? null, Boolean(s.isFeatured), s.durationMinutes]
    );
    for (const v of s.verses) {
      const vId = newId();
      await db.query(
        `INSERT INTO scripture_verses (id, scripture_id, verse_number, section_title, original_text, meter, provenance)
         VALUES ($1,$2,$3,$4,$5,$6,'traditional_verified')`,
        [vId, sId, v.verseNumber, v.sectionTitle ?? null, v.originalText, v.meter ?? null]
      );
      if (v.iast) {
        await db.query(
          `INSERT INTO transliterations (id, verse_id, script_code, transliterated_text, standard)
           VALUES ($1,$2,'IAST',$3,'IAST')`,
          [newId(), vId, v.iast]
        );
      }
      if (v.fullMeaningEn) {
        await db.query(
          `INSERT INTO translations (id, verse_id, language_code, full_meaning, provenance)
           VALUES ($1,$2,'en',$3,'traditional_verified')`,
          [newId(), vId, v.fullMeaningEn]
        );
      }
      if (v.fullMeaningHi) {
        await db.query(
          `INSERT INTO translations (id, verse_id, language_code, full_meaning, provenance)
           VALUES ($1,$2,'hi',$3,'traditional_verified')`,
          [newId(), vId, v.fullMeaningHi]
        );
      }
    }
  }

  for (const p of VERIFIED_PUJAS) {
    const pId = newId();
    await db.query(
      `INSERT INTO puja_guides (id, slug, title, deity, duration_minutes, difficulty, overview, preparation, samagri, completion_checklist, source_info, publication_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11,'published')`,
      [pId, p.slug, p.title, p.deity, p.durationMinutes, p.difficulty, p.overview, p.preparation, JSON.stringify(p.samagri), JSON.stringify(p.completionChecklist), p.sourceInfo]
    );
    for (const st of p.steps) {
      await db.query(
        `INSERT INTO puja_steps (id, puja_id, step_number, title, instruction, mantra_text, duration_minutes)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [newId(), pId, st.stepNumber, st.title, st.instruction, st.mantraText ?? null, st.durationMinutes]
      );
    }
  }

  for (const f of VERIFIED_FESTIVALS) {
    await db.query(
      `INSERT INTO festivals (id, slug, name, festival_date, category, deity, tithi_name, description, publication_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'published')`,
      [newId(), f.slug, f.name, f.festivalDate, f.category, f.deity, f.tithiName, f.description]
    );
  }

  // Re-apply search_aliases population
  await db.query(`UPDATE scriptures SET search_aliases = '["हनुमान चालीसा","हनुमच्चालीसा","hanuman","chalisa"]'::jsonb WHERE slug = 'hanuman-chalisa'`);
  await db.query(`UPDATE scriptures SET search_aliases = '["भगवद गीता","श्रीमद्भगवद्गीता","gita","bhagavad","krishna"]'::jsonb WHERE slug = 'bhagavad-gita-chapter-12'`);
  await db.query(`UPDATE puja_guides SET search_aliases = '["रुद्राभिषेक","शिव पूजा","rudrabhishek","shiva","puja"]'::jsonb WHERE slug = 'rudrabhishek'`);

  for (const domain of ['scripture', 'personal_library', 'panchang', 'japamala', 'puja', 'reminder']) {
    await db.query(
      `INSERT INTO mcp_server_registry (id, domain, display_name, description, is_enabled, disabled_tools, rate_limit_per_min, timeout_ms)
       VALUES ($1,$2,$3,'Eval MCP server',TRUE,'[]'::jsonb,120,15000)
       ON CONFLICT (domain) DO NOTHING`,
      [newId(), domain, domain]
    );
  }

  return userId;
}

async function runForProvider(provider: 'openai' | 'gemini', userId: string) {
  const db = getDb();
  process.env.AI_PROVIDER = provider;
  await db.query(
    `INSERT INTO platform_settings (key, value, category, description)
     VALUES ('ai.active_provider', $1::jsonb, 'ai', 'Eval override')
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [JSON.stringify(provider)]
  );

  const results: Array<{
    provider: string;
    caseId: string;
    language: AppLanguage;
    ok: boolean;
    latencyMs: number;
    zeroMcpLeak: boolean;
    scriptMatch: boolean;
    sanskritDistinctFromHindi: boolean;
    referencesCount: number;
    excerpt: string;
    error?: string;
  }> = [];

  for (const tc of EVAL_CASES) {
    const started = Date.now();
    try {
      const turn = await runCompanionTurn({
        message: tc.prompt,
        language: tc.language,
        actor: { actorType: 'user', userId, correlationId: newId() },
      });
      const latencyMs = Date.now() - started;
      const grade = gradeResponse(tc.language, turn.content);
      results.push({
        provider,
        caseId: tc.id,
        language: tc.language,
        ok: !turn.blocked && grade.zeroMcpLeak && grade.scriptMatch && grade.sanskritDistinctFromHindi,
        latencyMs,
        zeroMcpLeak: grade.zeroMcpLeak,
        scriptMatch: grade.scriptMatch,
        sanskritDistinctFromHindi: grade.sanskritDistinctFromHindi,
        referencesCount: turn.references.length,
        excerpt: turn.content.replace(/\s+/g, ' ').slice(0, 140),
      });
      console.log(
        `[${provider}] ${tc.id} (${tc.language}) ${latencyMs}ms | leakFree=${grade.zeroMcpLeak} script=${grade.scriptMatch} saPure=${grade.sanskritDistinctFromHindi} refs=${turn.references.length}`
      );
    } catch (err) {
      const latencyMs = Date.now() - started;
      const msg = err instanceof Error ? err.message : String(err);
      results.push({
        provider,
        caseId: tc.id,
        language: tc.language,
        ok: false,
        latencyMs,
        zeroMcpLeak: true,
        scriptMatch: false,
        sanskritDistinctFromHindi: false,
        referencesCount: 0,
        excerpt: '',
        error: msg.slice(0, 180),
      });
      console.log(`[${provider}] ${tc.id} ERROR (${latencyMs}ms): ${msg.slice(0, 160)}`);
    }
  }

  return results;
}

async function main() {
  loadLocalEnv();
  const providers: Array<'openai' | 'gemini'> = [];
  if (process.env.OPENAI_API_KEY?.trim()) providers.push('openai');
  if (process.env.GEMINI_API_KEY?.trim()) providers.push('gemini');

  if (providers.length === 0) {
    console.error('No live AI API keys found in .env (OPENAI_API_KEY / GEMINI_API_KEY).');
    process.exit(1);
  }

  console.log('[eval:ai] Evaluating live providers against isolated in-memory PGlite DB:', providers.join(', '));
  const userId = await seedEvalMemoryDb();

  const allResults = [];
  for (const p of providers) {
    allResults.push(...(await runForProvider(p, userId)));
  }

  fs.mkdirSync(path.join(process.cwd(), '.local'), { recursive: true });
  const outPath = path.join(process.cwd(), '.local', 'eval-multilingual-results.json');
  fs.writeFileSync(outPath, JSON.stringify({ executedAt: new Date().toISOString(), providers, results: allResults }, null, 2), 'utf8');

  const passed = allResults.filter((r) => r.ok).length;
  console.log(`\n[eval:ai] Summary: ${passed}/${allResults.length} passed. Saved JSON -> ${outPath}`);
  setDbForTests(undefined);
}

main().catch((err) => {
  console.error('[eval:ai] Fatal:', err);
  process.exit(1);
});
