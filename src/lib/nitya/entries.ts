import { getDb } from '@/lib/db/client';
import { newId } from '@/lib/security/password';
import { isAllowlistedExternalUrl } from '@/lib/scriptures/external-discovery';

export type NityaContentType = 'scripture' | 'prayer' | 'mantra' | 'stuti' | 'chapter' | 'reflection';
export type NityaContentOrigin = 'archive' | 'external_source' | 'ai_composed' | 'user_created';
export type NityaVerificationStatus =
  | 'verified_scripture'
  | 'verified_traditional_prayer'
  | 'external_attributed'
  | 'ai_composed'
  | 'user_created';

export interface NityaChapterEntry {
  number: number;
  title: string;
  originalText: string;
  transliteration?: string;
  meaning?: string;
  sourceUrl?: string;
}

export interface SaveNityaEntryInput {
  title?: string;
  collectionName?: string;
  contentType?: NityaContentType;
  scriptureSlug?: string;
  originalText?: string;
  transliteration?: string;
  meaning?: string;
  languageCode?: string;
  sourceName?: string;
  sourceUrl?: string;
  attribution?: string;
  /** Caller-provided hint — ALWAYS overridden server-side according to contentOrigin! */
  verificationStatus?: NityaVerificationStatus;
  contentOrigin: NityaContentOrigin;
  chapterOrSection?: string;
  chapters?: NityaChapterEntry[];
}

export interface NityaEntryRecord {
  id: string;
  user_id: string;
  title: string;
  normalized_key: string;
  collection_name: string;
  content_type: NityaContentType;
  scripture_slug: string | null;
  original_text: string | null;
  transliteration: string | null;
  meaning: string | null;
  language_code: string;
  source_name: string | null;
  source_url: string | null;
  attribution: string | null;
  verification_status: NityaVerificationStatus;
  content_origin: NityaContentOrigin;
  chapter_or_section: string | null;
  chapters_json: NityaChapterEntry[];
  is_user_created: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface SaveNityaEntryResult {
  saved: boolean;
  alreadyExists: boolean;
  error?: string;
  entry?: NityaEntryRecord;
  href: string;
}

function normalizeToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0900-\u097f]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function computeNityaNormalizedKey(params: {
  scriptureSlug?: string | null;
  title: string;
  chapterOrSection?: string | null;
}): string {
  const base = normalizeToken(params.scriptureSlug || params.title) || 'entry';
  const sec = params.chapterOrSection ? normalizeToken(params.chapterOrSection) : '';
  return sec ? `${base}::${sec}` : base;
}

function mapRow(row: NityaEntryRecord): NityaEntryRecord {
  return {
    ...row,
    chapters_json: Array.isArray(row.chapters_json) ? row.chapters_json : [],
  };
}

export async function saveNityaEntry(
  userId: string,
  input: SaveNityaEntryInput
): Promise<SaveNityaEntryResult> {
  if (!userId) {
    return { saved: false, alreadyExists: false, error: 'Authentication required', href: '/nitya' };
  }

  const db = getDb();
  const origin = input.contentOrigin;
  const collectionName = (input.collectionName || 'general').trim().slice(0, 60) || 'general';
  const languageCode = (input.languageCode || 'en').trim().slice(0, 12) || 'en';
  const chapterOrSection = input.chapterOrSection?.trim().slice(0, 160) || null;
  const contentType: NityaContentType = input.contentType || 'prayer';

  let resolvedTitle = input.title?.trim().slice(0, 200) || '';
  let resolvedSlug: string | null = input.scriptureSlug?.trim() || null;
  let originalText: string | null = input.originalText?.trim() || null;
  let transliteration: string | null = input.transliteration?.trim() || null;
  let meaning: string | null = input.meaning?.trim() || null;
  let sourceName: string | null = input.sourceName?.trim() || null;
  let sourceUrl: string | null = input.sourceUrl?.trim() || null;
  let attribution: string | null = input.attribution?.trim() || null;
  let verificationStatus: NityaVerificationStatus;
  let isUserCreated = false;
  const chapters: NityaChapterEntry[] = Array.isArray(input.chapters)
    ? input.chapters.slice(0, 30).map((c, idx) => ({
        number: Number.isInteger(c.number) ? c.number : idx + 1,
        title: String(c.title || `Chapter ${idx + 1}`).slice(0, 200),
        originalText: String(c.originalText || '').slice(0, 24_000),
        transliteration: c.transliteration ? String(c.transliteration).slice(0, 24_000) : undefined,
        meaning: c.meaning ? String(c.meaning).slice(0, 24_000) : undefined,
        sourceUrl: c.sourceUrl && isAllowlistedExternalUrl(c.sourceUrl) ? c.sourceUrl : undefined,
      }))
    : [];

  // Strict server-side provenance enforcement
  if (origin === 'archive') {
    const scRes = resolvedSlug
      ? await db.query<{
          id: string;
          slug: string;
          title: string;
          category: string;
          summary: string | null;
          verification_status: string;
          copyright_info: string | null;
          source_name: string | null;
          license_type: string | null;
        }>(
          `SELECT s.id, s.slug, s.title, s.category, s.summary, s.verification_status, s.copyright_info,
                  c.name AS source_name, c.license_type
           FROM scriptures s
           LEFT JOIN content_sources c ON c.id = s.source_id
           WHERE s.slug = $1 AND s.publication_status = 'published'
           LIMIT 1`,
          [resolvedSlug]
        )
      : resolvedTitle
        ? await db.query<{
            id: string;
            slug: string;
            title: string;
            category: string;
            summary: string | null;
            verification_status: string;
            copyright_info: string | null;
            source_name: string | null;
            license_type: string | null;
          }>(
            `SELECT s.id, s.slug, s.title, s.category, s.summary, s.verification_status, s.copyright_info,
                    c.name AS source_name, c.license_type
             FROM scriptures s
             LEFT JOIN content_sources c ON c.id = s.source_id
             WHERE LOWER(s.title) = LOWER($1) AND s.publication_status = 'published'
             LIMIT 1`,
            [resolvedTitle]
          )
        : { rows: [] };

    const sc = scRes.rows[0];
    if (!sc) {
      return {
        saved: false,
        alreadyExists: false,
        error: 'Scripture not found in the verified NityaDham archive',
        href: '/library',
      };
    }

    resolvedSlug = sc.slug;
    resolvedTitle = sc.title;
    sourceName = sc.source_name || 'NityaDham Verified Archive';
    attribution = sc.copyright_info || sc.license_type || 'Verified Public-Domain Traditional Text';
    verificationStatus = 'verified_scripture';
    isUserCreated = false;

    const versesRes = await db.query<{
      verse_number: number;
      original_text: string;
    }>(
      `SELECT verse_number, original_text
       FROM scripture_verses
       WHERE scripture_id = $1
       ORDER BY verse_number ASC
       LIMIT 120`,
      [sc.id]
    );
    if (versesRes.rows.length > 0 && !originalText) {
      originalText = versesRes.rows.map((v) => `${v.verse_number}. ${v.original_text}`).join('\n\n');
    }

    if (!transliteration) {
      const tlRes = await db.query<{ verse_number: number; transliterated_text: string }>(
        `SELECT v.verse_number, tl.transliterated_text
         FROM transliterations tl
         JOIN scripture_verses v ON v.id = tl.verse_id
         WHERE v.scripture_id = $1
         ORDER BY v.verse_number ASC
         LIMIT 120`,
        [sc.id]
      );
      if (tlRes.rows.length > 0) {
        transliteration = tlRes.rows.map((t) => `${t.verse_number}. ${t.transliterated_text}`).join('\n\n');
      }
    }

    if (!meaning) {
      const preferredLang = ['hi', 'en', 'hinglish', 'sa'].includes(languageCode) ? languageCode : 'en';
      const trRes = await db.query<{ verse_number: number; full_meaning: string }>(
        `SELECT v.verse_number, t.full_meaning
         FROM translations t
         JOIN scripture_verses v ON v.id = t.verse_id
         WHERE v.scripture_id = $1 AND t.language_code = $2
         ORDER BY v.verse_number ASC
         LIMIT 120`,
        [sc.id, preferredLang]
      );
      if (trRes.rows.length > 0) {
        meaning = trRes.rows.map((t) => `${t.verse_number}. ${t.full_meaning}`).join('\n\n');
      } else if (sc.summary) {
        meaning = sc.summary;
      }
    }

    // Mirror into bookmarks table for backward compatibility
    await db.query(
      `INSERT INTO bookmarks (id, user_id, scripture_id, scripture_slug, verse_number, note)
       VALUES ($1,$2,$3,$4,0,$5)
       ON CONFLICT (user_id, scripture_slug, verse_number) DO NOTHING`,
      [newId(), userId, sc.id, sc.slug, `Added to Personal Nitya (${collectionName})`]
    );
  } else if (origin === 'external_source') {
    if (!resolvedTitle) {
      return { saved: false, alreadyExists: false, error: 'Title is required for external scripture entries', href: '/nitya' };
    }
    if (!sourceName || !sourceUrl || !isAllowlistedExternalUrl(sourceUrl)) {
      return {
        saved: false,
        alreadyExists: false,
        error: 'External scripture entries require an approved allowlisted HTTPS source URL and source name',
        href: '/nitya',
      };
    }
    if (!originalText && chapters.length === 0) {
      return {
        saved: false,
        alreadyExists: false,
        error: 'External scripture entries require non-empty retrieved text or chapters',
        href: '/nitya',
      };
    }
    // Never auto-promote unreviewed external fetches to verified_scripture
    verificationStatus = 'external_attributed';
    isUserCreated = false;
    attribution = attribution || `Attributed external source: ${sourceName} (${sourceUrl})`;
  } else if (origin === 'ai_composed') {
    if (!resolvedTitle) {
      return { saved: false, alreadyExists: false, error: 'Title is required for AI-composed devotional entries', href: '/nitya' };
    }
    if (!originalText && !meaning) {
      return {
        saved: false,
        alreadyExists: false,
        error: 'AI-composed devotional entries require prayer text or meaning',
        href: '/nitya',
      };
    }
    // ALWAYS enforce ai_composed — even if caller tried to pass verified_scripture!
    verificationStatus = 'ai_composed';
    isUserCreated = true;
    sourceName = 'NityaDham AI Spiritual Companion (Original Composition)';
    sourceUrl = null;
    attribution =
      'AI-composed original devotional prayer created at the devotee’s request. Not a canonical Vedic, Puranic, or traditional scripture.';
  } else {
    if (!resolvedTitle) {
      return { saved: false, alreadyExists: false, error: 'Title is required for personal entries', href: '/nitya' };
    }
    verificationStatus = 'user_created';
    isUserCreated = true;
    sourceName = sourceName || 'Personal User Entry';
    sourceUrl = null;
    attribution = attribution || 'Personal devotional entry added by the account owner.';
  }

  const normalizedKey = computeNityaNormalizedKey({
    scriptureSlug: resolvedSlug,
    title: resolvedTitle,
    chapterOrSection,
  });

  // Deterministic duplicate check
  const existing = await db.query<NityaEntryRecord>(
    `SELECT * FROM nitya_entries WHERE user_id = $1 AND normalized_key = $2 LIMIT 1`,
    [userId, normalizedKey]
  );
  if (existing.rows[0]) {
    return {
      saved: false,
      alreadyExists: true,
      entry: mapRow(existing.rows[0]),
      href: '/nitya',
    };
  }

  const orderRes = await db.query<{ next_order: number }>(
    `SELECT COALESCE(MAX(display_order) + 1, 0)::int AS next_order FROM nitya_entries WHERE user_id = $1`,
    [userId]
  );
  const nextOrder = orderRes.rows[0]?.next_order ?? 0;
  const id = newId();

  const insertRes = await db.query<NityaEntryRecord>(
    `INSERT INTO nitya_entries (
      id, user_id, title, normalized_key, collection_name, content_type, scripture_slug,
      original_text, transliteration, meaning, language_code, source_name, source_url,
      attribution, verification_status, content_origin, chapter_or_section, chapters_json,
      is_user_created, display_order
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,
      $8,$9,$10,$11,$12,$13,
      $14,$15,$16,$17,$18::jsonb,
      $19,$20
    )
    ON CONFLICT (user_id, normalized_key) DO NOTHING
    RETURNING *`,
    [
      id,
      userId,
      resolvedTitle,
      normalizedKey,
      collectionName,
      contentType,
      resolvedSlug,
      originalText,
      transliteration,
      meaning,
      languageCode,
      sourceName,
      sourceUrl,
      attribution,
      verificationStatus,
      origin,
      chapterOrSection,
      JSON.stringify(chapters),
      isUserCreated,
      nextOrder,
    ]
  );

  if (!insertRes.rows[0]) {
    // Race-condition duplicate fallback
    const race = await db.query<NityaEntryRecord>(
      `SELECT * FROM nitya_entries WHERE user_id = $1 AND normalized_key = $2 LIMIT 1`,
      [userId, normalizedKey]
    );
    if (race.rows[0]) {
      return { saved: false, alreadyExists: true, entry: mapRow(race.rows[0]), href: '/nitya' };
    }
    return { saved: false, alreadyExists: false, error: 'Failed to persist Nitya entry', href: '/nitya' };
  }

  return {
    saved: true,
    alreadyExists: false,
    entry: mapRow(insertRes.rows[0]),
    href: '/nitya',
  };
}

export async function listNityaEntries(userId: string): Promise<NityaEntryRecord[]> {
  if (!userId) return [];
  const db = getDb();
  const res = await db.query<NityaEntryRecord>(
    `SELECT * FROM nitya_entries WHERE user_id = $1 ORDER BY display_order ASC, created_at DESC, id ASC`,
    [userId]
  );
  return res.rows.map(mapRow);
}

export async function listNityaEntriesPaginated(
  userId: string,
  params: {
    q?: string;
    contentOrigin?: string;
    contentType?: string;
    languageCode?: string;
    collectionName?: string;
    page?: number;
    pageSize?: number;
  }
): Promise<{ items: NityaEntryRecord[]; total: number; page: number; pageSize: number }> {
  if (!userId) return { items: [], total: 0, page: 1, pageSize: 20 };
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const page = Math.max(1, params.page ?? 1);
  const offset = (page - 1) * pageSize;

  const conds: string[] = [`user_id = $1`];
  const values: unknown[] = [userId];

  if (params.contentOrigin && params.contentOrigin !== 'all') {
    values.push(params.contentOrigin);
    conds.push(`content_origin = $${values.length}`);
  }
  if (params.contentType && params.contentType !== 'all') {
    values.push(params.contentType);
    conds.push(`content_type = $${values.length}`);
  }
  if (params.languageCode && params.languageCode !== 'all') {
    values.push(params.languageCode);
    conds.push(`language_code = $${values.length}`);
  }
  if (params.collectionName && params.collectionName !== 'all') {
    values.push(params.collectionName);
    conds.push(`collection_name = $${values.length}`);
  }
  if (params.q && params.q.trim()) {
    values.push(`%${params.q.trim()}%`);
    const idx = values.length;
    conds.push(
      `(title ILIKE $${idx} OR chapter_or_section ILIKE $${idx} OR collection_name ILIKE $${idx} OR source_name ILIKE $${idx})`
    );
  }

  const where = conds.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM nitya_entries WHERE ${where}`,
    values
  );

  values.push(pageSize, offset);
  const rowsRes = await db.query<NityaEntryRecord>(
    `SELECT * FROM nitya_entries
     WHERE ${where}
     ORDER BY display_order ASC, created_at DESC, id ASC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return {
    items: rowsRes.rows.map(mapRow),
    total: Number(countRes.rows[0]?.count || 0),
    page,
    pageSize,
  };
}

export async function updateNityaEntry(
  userId: string,
  entryId: string,
  patch: {
    title?: string;
    collectionName?: string;
    contentType?: NityaContentType;
    originalText?: string;
    transliteration?: string;
    meaning?: string;
    languageCode?: string;
    chapterOrSection?: string;
  }
): Promise<{ updated: boolean; entry?: NityaEntryRecord; error?: string }> {
  if (!userId || !entryId) return { updated: false, error: 'Authentication and entry id required' };
  const db = getDb();

  const existing = await db.query<NityaEntryRecord>(
    `SELECT * FROM nitya_entries WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [entryId, userId]
  );
  const row = existing.rows[0];
  if (!row) return { updated: false, error: 'Entry not found or access denied' };

  // Canonical archive entries preserve original text immutably — only collection/label editable!
  const isCanonicalArchive = row.content_origin === 'archive';
  if (isCanonicalArchive && patch.originalText !== undefined && patch.originalText !== row.original_text) {
    return {
      updated: false,
      error: 'Original scripture text from the verified archive cannot be modified. You may change its collection.',
    };
  }

  const nextTitle = isCanonicalArchive ? row.title : patch.title?.trim().slice(0, 200) || row.title;
  const nextCollection = patch.collectionName?.trim().slice(0, 60) || row.collection_name;
  const nextType = isCanonicalArchive ? row.content_type : patch.contentType ?? row.content_type;
  const nextOrig = isCanonicalArchive
    ? row.original_text
    : patch.originalText !== undefined
      ? patch.originalText.trim() || null
      : row.original_text;
  const nextTrans =
    patch.transliteration !== undefined ? patch.transliteration.trim() || null : row.transliteration;
  const nextMeaning = patch.meaning !== undefined ? patch.meaning.trim() || null : row.meaning;
  const nextLang = patch.languageCode?.trim().slice(0, 12) || row.language_code;
  const nextChapter =
    patch.chapterOrSection !== undefined ? patch.chapterOrSection.trim().slice(0, 160) || null : row.chapter_or_section;

  const upd = await db.query<NityaEntryRecord>(
    `UPDATE nitya_entries
     SET title = $1, collection_name = $2, content_type = $3,
         original_text = $4, transliteration = $5, meaning = $6,
         language_code = $7, chapter_or_section = $8, updated_at = NOW()
     WHERE id = $9 AND user_id = $10
     RETURNING *`,
    [
      nextTitle,
      nextCollection,
      nextType,
      nextOrig,
      nextTrans,
      nextMeaning,
      nextLang,
      nextChapter,
      entryId,
      userId,
    ]
  );

  return { updated: true, entry: upd.rows[0] ? mapRow(upd.rows[0]) : undefined };
}

export async function getNityaEntry(userId: string, entryId: string): Promise<NityaEntryRecord | null> {
  if (!userId || !entryId) return null;
  const db = getDb();
  const res = await db.query<NityaEntryRecord>(
    `SELECT * FROM nitya_entries WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [entryId, userId]
  );
  return res.rows[0] ? mapRow(res.rows[0]) : null;
}

export async function removeNityaEntry(
  userId: string,
  params: { entryId?: string; title?: string }
): Promise<{ removed: boolean; removedId?: string; error?: string }> {
  if (!userId) return { removed: false, error: 'Authentication required' };
  const db = getDb();

  if (params.entryId) {
    const res = await db.query<{ id: string }>(
      `DELETE FROM nitya_entries WHERE id = $1 AND user_id = $2 RETURNING id`,
      [params.entryId, userId]
    );
    if (!res.rows[0]) {
      return { removed: false, error: 'Entry not found or access denied' };
    }
    return { removed: true, removedId: res.rows[0].id };
  }

  if (params.title) {
    const normalized = computeNityaNormalizedKey({ title: params.title });
    const res = await db.query<{ id: string }>(
      `DELETE FROM nitya_entries
       WHERE user_id = $1 AND (normalized_key = $2 OR LOWER(title) = LOWER($3))
       RETURNING id`,
      [userId, normalized, params.title.trim()]
    );
    if (!res.rows[0]) {
      return { removed: false, error: 'Entry not found or access denied' };
    }
    return { removed: true, removedId: res.rows[0].id };
  }

  return { removed: false, error: 'entryId or title is required' };
}

export async function reorderNityaEntries(
  userId: string,
  orderedIds: string[]
): Promise<{ updated: boolean; count: number; error?: string }> {
  if (!userId) return { updated: false, count: 0, error: 'Authentication required' };
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return { updated: false, count: 0, error: 'orderedIds array is required' };
  }

  const db = getDb();
  let updatedCount = 0;

  await db.transaction(async (tx) => {
    for (let idx = 0; idx < orderedIds.length; idx++) {
      const id = orderedIds[idx]!;
      const res = await tx.query<{ id: string }>(
        `UPDATE nitya_entries
         SET display_order = $1, updated_at = NOW()
         WHERE id = $2 AND user_id = $3
         RETURNING id`,
        [idx, id, userId]
      );
      if (res.rows[0]) updatedCount++;
    }
  });

  if (updatedCount === 0) {
    return { updated: false, count: 0, error: 'No matching entries found for this user' };
  }

  return { updated: true, count: updatedCount };
}
