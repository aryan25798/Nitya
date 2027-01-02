import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';
import { normalizeMultilingualQuery } from '@/lib/i18n/search';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const ALLOWED_SORTS = ['updated_desc', 'title_asc', 'title_desc', 'verses_desc', 'status_asc'] as const;

const VALID_CATEGORIES = [
  'chalisa', 'stotram', 'suktam', 'aarti', 'mantra', 'upanishads',
  'bhagavad_gita', 'ramayana', 'mahabharata', 'vrat_katha', 'puja_vidhi',
  'festival', 'other',
] as const;

const AUDIO_EXT_RE = /\.(mp3|m4a|wav|ogg|opus|aac)(\?.*)?$/i;

function slugifyTitle(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function splitRawPrayerText(raw: string): Array<{ verseNumber: number; originalText: string }> {
  const blocks = raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);
  return blocks.map((text, idx) => ({ verseNumber: idx + 1, originalText: text }));
}

const VerseInputSchema = z.object({
  verseNumber: z.number().int().min(1).max(10000),
  sectionTitle: z.string().max(160).optional(),
  originalText: z.string().min(1).max(20000),
  iast: z.string().max(20000).optional(),
  meaningEn: z.string().max(20000).optional(),
  meaningHi: z.string().max(20000).optional(),
  meaningHinglish: z.string().max(20000).optional(),
  meaningSa: z.string().max(20000).optional(),
  provenance: z.enum(['traditional_verified', 'editorial_reviewed', 'ai_assisted']).default('editorial_reviewed'),
});

const AudioInputSchema = z.object({
  title: z.string().min(1).max(200),
  audioUrl: z.string().url().refine((u) => {
    try {
      const p = new URL(u);
      return p.protocol === 'https:' && !p.username && !p.password && AUDIO_EXT_RE.test(p.pathname);
    } catch {
      return false;
    }
  }, 'Audio URL must be a valid HTTPS link ending in .mp3, .m4a, .wav, .ogg, .opus, or .aac'),
  artistOrReciter: z.string().max(160).optional(),
  durationSeconds: z.number().int().min(0).max(86400).default(0),
  licenseType: z.string().max(160).default('Public Domain / Licensed'),
  attribution: z.string().max(400).optional(),
});

const CreateScriptureSchema = z.object({
  slug: z.string().max(120).optional(),
  title: z.string().min(2, 'Title must be at least 2 characters').max(200),
  subtitle: z.string().max(300).optional(),
  category: z.enum(VALID_CATEGORIES),
  deity: z.string().max(120).optional(),
  originalLanguage: z.string().min(2).max(60).default('Sanskrit'),
  primaryScript: z.string().min(2).max(60).default('Devanagari'),
  summary: z.string().max(4000).optional(),
  copyrightInfo: z.string().max(300).default('Public Domain / Traditional Heritage'),
  sourceName: z.string().max(200).optional(),
  durationMinutes: z.number().int().min(1).max(300).default(5),
  isFeatured: z.boolean().default(false),
  verificationStatus: z.enum(['draft', 'pending_review', 'verified', 'published', 'archived', 'rejected']).default('draft'),
  publicationStatus: z.enum(['draft', 'published', 'archived']).default('draft'),
  searchAliases: z.array(z.string().min(1).max(120)).max(30).optional(),
  originalText: z.string().max(200000).optional(),
  verses: z.array(VerseInputSchema).max(1000).optional(),
  audioAsset: AudioInputSchema.optional(),
});

export async function GET(req: Request) {
  const auth = await requireAdmin('scriptures.read');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const category = searchParams.get('category');
  const status = searchParams.get('status');
  const review = searchParams.get('review');
  const { page, pageSize, offset, sort } = parsePaginationParams(searchParams, {
    defaultPageSize: 20,
    maxPageSize: 100,
    allowedSorts: ALLOWED_SORTS,
    defaultSort: 'updated_desc',
  });

  const conds = ['1 = 1'];
  const params: unknown[] = [];

  if (q) {
    const nq = normalizeMultilingualQuery(q);
    if (nq.terms.length > 0) {
      const orParts: string[] = [];
      for (const term of nq.terms) {
        params.push(`%${term}%`);
        const idx = params.length;
        orParts.push(`(s.title ILIKE $${idx} OR s.slug ILIKE $${idx} OR s.deity ILIKE $${idx} OR s.search_aliases::text ILIKE $${idx})`);
      }
      conds.push(`(${orParts.join(' OR ')})`);
    }
  }
  if (category && category !== 'all') {
    params.push(category);
    conds.push(`s.category = $${params.length}`);
  }
  if (status && status !== 'all') {
    params.push(status);
    conds.push(`s.publication_status = $${params.length}`);
  }
  if (review === 'ai_assisted') {
    conds.push(
      `EXISTS (SELECT 1 FROM translations t JOIN scripture_verses v ON v.id = t.verse_id WHERE v.scripture_id = s.id AND t.provenance = 'ai_assisted')`
    );
  }

  const orderBy =
    sort === 'title_asc'
      ? 's.title ASC, s.id ASC'
      : sort === 'title_desc'
        ? 's.title DESC, s.id ASC'
        : sort === 'verses_desc'
          ? 'COALESCE(vs.verse_count, 0) DESC, s.title ASC, s.id ASC'
          : sort === 'status_asc'
            ? 's.publication_status ASC, s.title ASC, s.id ASC'
            : 's.updated_at DESC, s.id ASC';

  const where = conds.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM scriptures s WHERE ${where}`, params);

  params.push(pageSize, offset);
  const rowsRes = await db.query(
    `WITH verse_stats AS (
       SELECT scripture_id, COUNT(*)::int AS verse_count
       FROM scripture_verses
       GROUP BY scripture_id
     ),
     trans_stats AS (
       SELECT v.scripture_id,
              COUNT(DISTINCT CASE WHEN t.language_code = 'en' THEN t.verse_id END)::int AS trans_en,
              COUNT(DISTINCT CASE WHEN t.language_code = 'hi' THEN t.verse_id END)::int AS trans_hi,
              COUNT(DISTINCT CASE WHEN t.language_code = 'hinglish' THEN t.verse_id END)::int AS trans_hinglish,
              COUNT(DISTINCT CASE WHEN t.language_code = 'sa' THEN t.verse_id END)::int AS trans_sa,
              COUNT(CASE WHEN t.provenance = 'ai_assisted' THEN 1 END)::int AS ai_assisted_count
       FROM translations t
       JOIN scripture_verses v ON v.id = t.verse_id
       GROUP BY v.scripture_id
     ),
     audio_stats AS (
       SELECT scripture_id, COUNT(*)::int AS audio_count
       FROM audio_assets
       GROUP BY scripture_id
     )
     SELECT s.id, s.slug, s.title, s.subtitle, s.category, s.deity, s.original_language,
            s.primary_script, s.summary, s.copyright_info, s.verification_status,
            s.publication_status, s.is_featured, s.duration_minutes, s.content_version,
            s.version, s.updated_at,
            COALESCE(vs.verse_count, 0) AS verse_count,
            COALESCE(ts.trans_en, 0) AS trans_en,
            COALESCE(ts.trans_hi, 0) AS trans_hi,
            COALESCE(ts.trans_hinglish, 0) AS trans_hinglish,
            COALESCE(ts.trans_sa, 0) AS trans_sa,
            COALESCE(ts.ai_assisted_count, 0) AS ai_assisted_count,
            COALESCE(au.audio_count, 0) AS audio_count
     FROM scriptures s
     LEFT JOIN verse_stats vs ON vs.scripture_id = s.id
     LEFT JOIN trans_stats ts ON ts.scripture_id = s.id
     LEFT JOIN audio_stats au ON au.scripture_id = s.id
     WHERE ${where}
     ORDER BY ${orderBy}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json(
    buildPaginatedResponse({
      items: rowsRes.rows,
      total: Number(countRes.rows[0]?.count || 0),
      page,
      pageSize,
    })
  );
}

export async function POST(req: Request) {
  const auth = await requireAdmin('scriptures.create');
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = CreateScriptureSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const firstMsg = Object.entries(fieldErrors)
      .map(([k, v]) => `${k}: ${(v ?? []).join(', ')}`)
      .filter(Boolean)
      .join(' | ');
    return NextResponse.json(
      { error: firstMsg || 'Invalid scripture data', fieldErrors, details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  // Require publish permission if creating directly as published
  if (d.publicationStatus === 'published' || d.verificationStatus === 'published') {
    const pubAuth = await requireAdmin('scriptures.publish');
    if (!pubAuth.ok) return pubAuth.response;
  }

  // Normalize or auto-generate a valid kebab-case slug from title
  const normalizedSlug = d.slug?.trim() ? slugifyTitle(d.slug) : slugifyTitle(d.title);
  if (!normalizedSlug || normalizedSlug.length < 2) {
    return NextResponse.json(
      {
        error: 'Could not derive a valid URL slug. Provide a slug using lowercase letters, numbers, and hyphens.',
        fieldErrors: { slug: ['Use lowercase letters, numbers, and hyphens (min 2 chars).'] },
      },
      { status: 400 }
    );
  }

  const db = getDb();
  const id = newId();

  // Resolve verses from explicit array OR raw originalText
  const versesToInsert =
    d.verses && d.verses.length > 0
      ? d.verses
      : d.originalText?.trim()
        ? splitRawPrayerText(d.originalText).map((v) => ({
            verseNumber: v.verseNumber,
            originalText: v.originalText,
            sectionTitle: undefined,
            iast: undefined,
            meaningEn: undefined,
            meaningHi: undefined,
            meaningHinglish: undefined,
            meaningSa: undefined,
            provenance: 'editorial_reviewed' as const,
          }))
        : [];

  // Duplicate verse number guard before starting transaction
  const seenVerseNums = new Set<number>();
  for (const v of versesToInsert) {
    if (seenVerseNums.has(v.verseNumber)) {
      return NextResponse.json(
        { error: `Duplicate verse number #${v.verseNumber} in submitted prayer content.` },
        { status: 400 }
      );
    }
    seenVerseNums.add(v.verseNumber);
  }

  const aliases = Array.from(
    new Set([d.title, ...(d.searchAliases ?? [])].map((s) => s.trim()).filter(Boolean))
  );

  try {
    let insertedVerseCount = 0;
    let insertedAudioCount = 0;

    await db.transaction(async (tx) => {
      let sourceId: string | null = null;
      if (d.sourceName?.trim()) {
        const cleanSource = d.sourceName.trim();
        const existingSource = await tx.query<{ id: string }>(
          'SELECT id FROM content_sources WHERE LOWER(name) = LOWER($1) LIMIT 1',
          [cleanSource]
        );
        if (existingSource.rows[0]) {
          sourceId = existingSource.rows[0].id;
        } else {
          sourceId = newId();
          await tx.query(
            `INSERT INTO content_sources (id, name, license_type) VALUES ($1,$2,$3)`,
            [sourceId, cleanSource, d.copyrightInfo || 'Public Domain / Traditional Heritage']
          );
        }
      }

      await tx.query(
        `INSERT INTO scriptures (
          id, slug, title, subtitle, category, deity, original_language, primary_script,
          summary, source_id, copyright_info, duration_minutes, is_featured,
          verification_status, publication_status, search_aliases, created_by_admin_id
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17)`,
        [
          id,
          normalizedSlug,
          d.title.trim(),
          d.subtitle?.trim() || null,
          d.category,
          d.deity?.trim() || null,
          d.originalLanguage.trim(),
          d.primaryScript.trim(),
          d.summary?.trim() || null,
          sourceId,
          d.copyrightInfo.trim(),
          d.durationMinutes,
          d.isFeatured,
          d.verificationStatus,
          d.publicationStatus,
          JSON.stringify(aliases),
          auth.admin.adminId,
        ]
      );

      for (const v of versesToInsert) {
        const verseId = newId();
        await tx.query(
          `INSERT INTO scripture_verses (id, scripture_id, verse_number, section_title, original_text, provenance)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [verseId, id, v.verseNumber, v.sectionTitle?.trim() || null, v.originalText, v.provenance]
        );
        insertedVerseCount++;

        if (v.iast?.trim()) {
          await tx.query(
            `INSERT INTO transliterations (id, verse_id, script_code, transliterated_text, standard, is_verified)
             VALUES ($1,$2,'latin_iast',$3,'IAST',TRUE)`,
            [newId(), verseId, v.iast.trim()]
          );
        }

        const trEntries: Array<[string, string | undefined]> = [
          ['en', v.meaningEn],
          ['hi', v.meaningHi],
          ['hinglish', v.meaningHinglish],
          ['sa', v.meaningSa],
        ];
        for (const [langCode, text] of trEntries) {
          if (!text?.trim()) continue;
          await tx.query(
            `INSERT INTO translations (id, verse_id, language_code, full_meaning, provenance, source_id)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [newId(), verseId, langCode, text.trim(), v.provenance, sourceId]
          );
        }
      }

      if (d.audioAsset) {
        await tx.query(
          `INSERT INTO audio_assets (id, scripture_id, title, artist_or_reciter, audio_url, duration_seconds, license_type, attribution, is_active)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE)`,
          [
            newId(),
            id,
            d.audioAsset.title.trim(),
            d.audioAsset.artistOrReciter?.trim() || null,
            d.audioAsset.audioUrl.trim(),
            d.audioAsset.durationSeconds,
            d.audioAsset.licenseType.trim(),
            d.audioAsset.attribution?.trim() || null,
          ]
        );
        insertedAudioCount = 1;
      }

      await tx.query(
        `INSERT INTO content_verification_records (id, scripture_id, previous_status, new_status, reviewer_admin_id, notes)
         VALUES ($1,$2,NULL,$3,$4,'Created via Superadmin Portal')`,
        [newId(), id, d.verificationStatus, auth.admin.adminId]
      );
    });

    await writeAuditLog({
      actorType: 'admin',
      actorId: auth.admin.adminId,
      actorEmail: auth.admin.email,
      action: 'scripture.create',
      targetEntity: 'scriptures',
      targetId: id,
      result: 'success',
      metadata: {
        slug: normalizedSlug,
        title: d.title,
        publicationStatus: d.publicationStatus,
        verseCount: insertedVerseCount,
        audioCount: insertedAudioCount,
      },
    });

    return NextResponse.json(
      {
        id,
        slug: normalizedSlug,
        ok: true,
        verseCount: insertedVerseCount,
        audioCount: insertedAudioCount,
        scripture: {
          id,
          slug: normalizedSlug,
          title: d.title.trim(),
          category: d.category,
          publication_status: d.publicationStatus,
          verification_status: d.verificationStatus,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const pgErr = err as { code?: string; message?: string };
    if (pgErr.code === '23505') {
      return NextResponse.json(
        { error: `A scripture with slug '${normalizedSlug}' already exists.` },
        { status: 409 }
      );
    }
    if (pgErr.code === '23514') {
      return NextResponse.json(
        { error: 'Submitted field violated a database validation constraint.' },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: 'Database transaction failed; no partial prayer record was created.' },
      { status: 500 }
    );
  }
}
