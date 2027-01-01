import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { normalizeMultilingualQuery } from '@/lib/i18n/search';
import {
  fetchExternalScriptureContent,
  searchExternalScriptureSources,
} from '@/lib/scriptures/external-discovery';
import type { McpToolMetadata } from '../types';

export const SCRIPTURE_TOOLS_META: McpToolMetadata[] = [
  {
    name: 'search_scriptures',
    domain: 'scripture',
    description: 'Search published verified scriptures by keyword, category, deity, or language.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keyword in Hindi, Hinglish, English, or Sanskrit' },
        category: { type: 'string', description: 'Category filter (chalisa, stotram, mantra, aarti, bhagavad_gita, upanishads, suktam)' },
        deity: { type: 'string', description: 'Deity filter (e.g. Shiva, Hanuman, Ganesha, Krishna, Lakshmi)' },
        language: { type: 'string', enum: ['hi', 'hinglish', 'en', 'sa'], description: 'Preferred response language' },
      },
    },
  },
  {
    name: 'get_scripture',
    domain: 'scripture',
    description: 'Get verified scripture details and summary by slug.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: { slug: { type: 'string', description: 'Scripture slug (e.g. hanuman-chalisa)' } },
      required: ['slug'],
    },
  },
  {
    name: 'get_verses',
    domain: 'scripture',
    description: 'Retrieve original verses for a verified scripture.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string' },
        verseNumber: { type: 'number', description: 'Optional specific verse number' },
      },
      required: ['slug'],
    },
  },
  {
    name: 'get_translations',
    domain: 'scripture',
    description: 'Get verified word-by-word and full translations for a scripture.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string' },
        languageCode: { type: 'string', enum: ['en', 'hi', 'hinglish', 'sa'], description: 'Language code (en, hi, hinglish, sa)' },
        verseNumber: { type: 'number' },
      },
      required: ['slug'],
    },
  },
  {
    name: 'get_transliteration',
    domain: 'scripture',
    description: 'Get verified IAST transliteration for a scripture.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string' },
        verseNumber: { type: 'number' },
      },
      required: ['slug'],
    },
  },
  {
    name: 'get_source_information',
    domain: 'scripture',
    description: 'Get scholarly source attribution, author lineage, and copyright/license info for a scripture.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: { slug: { type: 'string' } },
      required: ['slug'],
    },
  },
  {
    name: 'search_external_scripture_sources',
    domain: 'scripture',
    description:
      'Search approved authoritative public-domain external sources (Sanskrit/Hindi/English Wikisource) when a requested scripture is missing from the local archive. Recognizes alternate names such as Durga Saptashati / Devi Mahatmya / Chandi Path and returns structure metadata and source URLs.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Scripture title or alternate name (e.g. Durga Saptashati, Devi Mahatmya, Chandi Path)' },
        language: { type: 'string', enum: ['hi', 'hinglish', 'en', 'sa'] },
      },
      required: ['query'],
    },
  },
  {
    name: 'fetch_external_scripture_content',
    domain: 'scripture',
    description:
      'Fetch attributed text and optional structured chapters from an approved allowlisted external source URL returned by search_external_scripture_sources.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: {
        sourceUrl: { type: 'string', description: 'HTTPS URL from allowlisted Wikisource or sanskritdocuments.org' },
        chapterNumber: { type: 'number', description: 'Optional single chapter number (1–13) to fetch' },
        includeAllChapters: { type: 'boolean', description: 'Set true to retrieve structured chapters for multi-chapter scriptures' },
      },
      required: ['sourceUrl'],
    },
  },
];

function ok(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data) }] };
}

export function createScriptureMcpServer(): McpServer {
  const server = new McpServer({ name: 'nityadham-scripture-mcp', version: '1.0.0' });

  server.tool(
    'search_scriptures',
    'Search published verified scriptures by keyword in Hindi, Hinglish, English, or Sanskrit, category, or deity.',
    {
      query: z.string().optional(),
      category: z.string().optional(),
      deity: z.string().optional(),
      language: z.enum(['hi', 'hinglish', 'en', 'sa']).optional(),
    },
    async ({ query, category, deity, language }) => {
      const db = getDb();
      const conds = [`publication_status = 'published'`];
      const params: unknown[] = [];
      if (category) {
        params.push(category);
        conds.push(`category = $${params.length}`);
      }
      if (deity) {
        const nd = normalizeMultilingualQuery(deity);
        const deityTerms = nd.terms.length > 0 ? nd.terms : [deity];
        const parts: string[] = [];
        for (const t of deityTerms) {
          params.push(`%${t}%`);
          parts.push(`(deity ILIKE $${params.length} OR search_aliases::text ILIKE $${params.length})`);
        }
        conds.push(`(${parts.join(' OR ')})`);
      }
      if (query) {
        const nq = normalizeMultilingualQuery(query);
        if (nq.terms.length > 0) {
          const parts: string[] = [];
          for (const t of nq.terms) {
            params.push(`%${t}%`);
            const idx = params.length;
            parts.push(
              `(title ILIKE $${idx} OR subtitle ILIKE $${idx} OR summary ILIKE $${idx} OR deity ILIKE $${idx} OR slug ILIKE $${idx} OR search_aliases::text ILIKE $${idx})`
            );
          }
          conds.push(`(${parts.join(' OR ')})`);
        }
      }
      const res = await db.query(
        `SELECT slug, title, subtitle, category, deity, original_language, primary_script, duration_minutes, verification_status
         FROM scriptures WHERE ${conds.join(' AND ')} ORDER BY is_featured DESC, title ASC LIMIT 12`,
        params
      );
      return ok({ requestedLanguage: language ?? 'en', items: res.rows });
    }
  );

  server.tool(
    'get_scripture',
    'Get verified scripture details by slug.',
    { slug: z.string().min(1) },
    async ({ slug }) => {
      const db = getDb();
      const res = await db.query(
        `SELECT s.slug, s.title, s.subtitle, s.category, s.deity, s.original_language, s.primary_script,
                s.summary, s.verification_status, s.copyright_info, s.duration_minutes, c.name AS source_name
         FROM scriptures s LEFT JOIN content_sources c ON c.id = s.source_id
         WHERE s.slug = $1 AND s.publication_status = 'published' LIMIT 1`,
        [slug]
      );
      return ok(res.rows[0] ?? { error: 'Scripture not found' });
    }
  );

  server.tool(
    'get_verses',
    'Retrieve original verses for a verified scripture.',
    { slug: z.string().min(1), verseNumber: z.number().int().optional() },
    async ({ slug, verseNumber }) => {
      const db = getDb();
      const params: unknown[] = [slug];
      let extra = '';
      if (verseNumber !== undefined) {
        params.push(verseNumber);
        extra = `AND v.verse_number = $2`;
      }
      const res = await db.query(
        `SELECT v.verse_number, v.section_title, v.original_text, v.meter, v.provenance
         FROM scripture_verses v JOIN scriptures s ON s.id = v.scripture_id
         WHERE s.slug = $1 AND s.publication_status = 'published' ${extra}
         ORDER BY v.verse_number ASC`,
        params
      );
      return ok({ slug, verses: res.rows });
    }
  );

  server.tool(
    'get_translations',
    'Get verified translations and word meanings for a scripture. Never substitutes another language silently.',
    {
      slug: z.string().min(1),
      languageCode: z.enum(['en', 'hi', 'hinglish', 'sa']).default('en'),
      verseNumber: z.number().int().optional(),
    },
    async ({ slug, languageCode, verseNumber }) => {
      const db = getDb();
      const availRes = await db.query<{ language_code: string }>(
        `SELECT DISTINCT t.language_code
         FROM translations t
         JOIN scripture_verses v ON v.id = t.verse_id
         JOIN scriptures s ON s.id = v.scripture_id
         WHERE s.slug = $1 AND s.publication_status = 'published'`,
        [slug]
      );
      const availableLanguages = availRes.rows.map((r) => r.language_code);

      const params: unknown[] = [slug, languageCode];
      let extra = '';
      if (verseNumber !== undefined) {
        params.push(verseNumber);
        extra = `AND v.verse_number = $3`;
      }
      const res = await db.query(
        `SELECT v.verse_number, t.language_code, t.word_by_word, t.full_meaning, t.explanation, t.provenance
         FROM translations t
         JOIN scripture_verses v ON v.id = t.verse_id
         JOIN scriptures s ON s.id = v.scripture_id
         WHERE s.slug = $1 AND t.language_code = $2 AND s.publication_status = 'published' ${extra}
         ORDER BY v.verse_number ASC`,
        params
      );

      if (res.rows.length === 0) {
        return ok({
          slug,
          requestedLanguage: languageCode,
          available: false,
          availableLanguages,
          translations: [],
          notice:
            'Verified translation is not yet available in this language. Do not fabricate or silently substitute another language.',
        });
      }

      return ok({
        slug,
        requestedLanguage: languageCode,
        available: true,
        availableLanguages,
        translations: res.rows,
      });
    }
  );

  server.tool(
    'get_transliteration',
    'Get verified IAST transliteration for a scripture.',
    { slug: z.string().min(1), verseNumber: z.number().int().optional() },
    async ({ slug, verseNumber }) => {
      const db = getDb();
      const params: unknown[] = [slug];
      let extra = '';
      if (verseNumber !== undefined) {
        params.push(verseNumber);
        extra = `AND v.verse_number = $2`;
      }
      const res = await db.query(
        `SELECT v.verse_number, tl.script_code, tl.transliterated_text, tl.standard, tl.is_verified
         FROM transliterations tl
         JOIN scripture_verses v ON v.id = tl.verse_id
         JOIN scriptures s ON s.id = v.scripture_id
         WHERE s.slug = $1 AND s.publication_status = 'published' ${extra}
         ORDER BY v.verse_number ASC`,
        params
      );
      return ok({ slug, transliterations: res.rows });
    }
  );

  server.tool(
    'get_source_information',
    'Get source attribution and copyright metadata for a scripture.',
    { slug: z.string().min(1) },
    async ({ slug }) => {
      const db = getDb();
      const res = await db.query(
        `SELECT s.slug, s.title, s.copyright_info, s.verification_status,
                c.name AS source_name, c.author_or_lineage, c.license_type, c.verified_by_scholar
         FROM scriptures s LEFT JOIN content_sources c ON c.id = s.source_id
         WHERE s.slug = $1 AND s.publication_status = 'published' LIMIT 1`,
        [slug]
      );
      return ok(res.rows[0] ?? { error: 'Scripture not found' });
    }
  );

  server.tool(
    'search_external_scripture_sources',
    'Search approved authoritative external sources (Wikisource) for scriptures missing from the local archive.',
    {
      query: z.string().min(1).max(200),
      language: z.enum(['hi', 'hinglish', 'en', 'sa']).optional(),
    },
    async ({ query, language }) => {
      const result = await searchExternalScriptureSources({ query, language });
      return ok(result);
    }
  );

  server.tool(
    'fetch_external_scripture_content',
    'Fetch attributed text and optional structured chapters from an allowlisted external source URL.',
    {
      sourceUrl: z.string().url(),
      chapterNumber: z.number().int().min(1).max(20).optional(),
      includeAllChapters: z.boolean().optional(),
    },
    async ({ sourceUrl, chapterNumber, includeAllChapters }) => {
      const result = await fetchExternalScriptureContent({
        sourceUrl,
        chapterNumber,
        includeAllChapters,
      });
      return ok(result);
    }
  );

  return server;
}
