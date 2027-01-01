import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { newId } from '@/lib/security/password';
import {
  listNityaEntries,
  removeNityaEntry,
  reorderNityaEntries,
  saveNityaEntry,
} from '@/lib/nitya/entries';
import type { ActorContext, McpToolMetadata } from '../types';

export const PERSONAL_LIBRARY_TOOLS_META: McpToolMetadata[] = [
  {
    name: 'save_prayer',
    domain: 'personal_library',
    description: 'Bookmark or save a prayer/scripture into the authenticated user’s personal collection.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: { scriptureSlug: { type: 'string' }, note: { type: 'string' } },
      required: ['scriptureSlug'],
    },
  },
  {
    name: 'remove_prayer',
    domain: 'personal_library',
    description: 'Remove a saved prayer bookmark.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: { scriptureSlug: { type: 'string' } },
      required: ['scriptureSlug'],
    },
  },
  {
    name: 'create_playlist',
    domain: 'personal_library',
    description: 'Create a new personal prayer playlist.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        collectionType: { type: 'string', enum: ['pratah', 'sandhya', 'night', 'weekday', 'festival', 'custom'] },
      },
      required: ['name'],
    },
  },
  {
    name: 'update_playlist',
    domain: 'personal_library',
    description: 'Add a scripture to an existing personal playlist.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: { playlistId: { type: 'string' }, scriptureSlug: { type: 'string' } },
      required: ['playlistId', 'scriptureSlug'],
    },
  },
  {
    name: 'get_playlists',
    domain: 'personal_library',
    description: 'List the authenticated user’s personal playlists.',
    requiresAuth: true,
    isMutating: false,
    jsonSchema: { type: 'object', properties: {} },
  },
  {
    name: 'create_routine',
    domain: 'personal_library',
    description: 'Create a daily or weekday spiritual routine (My Nitya) with steps.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        scheduleType: { type: 'string', enum: ['daily', 'weekday', 'weekly', 'festival', 'custom'] },
        estimatedMinutes: { type: 'number' },
        steps: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              scriptureSlug: { type: 'string' },
              durationMinutes: { type: 'number' },
            },
            required: ['title'],
          },
        },
      },
      required: ['name'],
    },
  },
  {
    name: 'update_routine',
    domain: 'personal_library',
    description: 'Update an existing routine name or active status.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: { routineId: { type: 'string' }, name: { type: 'string' }, isActive: { type: 'boolean' } },
      required: ['routineId'],
    },
  },
  {
    name: 'save_nitya_entry',
    domain: 'personal_library',
    description:
      'Save a structured entry into the authenticated user’s Personal Nitya library. Supports verified archive scriptures (contentOrigin="archive" with scriptureSlug), attributed external scriptures/chapters (contentOrigin="external_source" with allowlisted sourceUrl), or clearly labelled AI-composed devotional prayers (contentOrigin="ai_composed"). Enforces duplicate prevention and server-side provenance rules.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        collectionName: { type: 'string', description: 'e.g. general, pratah, sandhya, night, navratri, weekday' },
        contentType: { type: 'string', enum: ['scripture', 'prayer', 'mantra', 'stuti', 'chapter', 'reflection'] },
        scriptureSlug: { type: 'string', description: 'Required when contentOrigin="archive"' },
        originalText: { type: 'string' },
        transliteration: { type: 'string' },
        meaning: { type: 'string' },
        languageCode: { type: 'string', enum: ['en', 'hi', 'hinglish', 'sa'] },
        sourceName: { type: 'string' },
        sourceUrl: { type: 'string', description: 'Allowlisted HTTPS URL required for external_source' },
        attribution: { type: 'string' },
        contentOrigin: { type: 'string', enum: ['archive', 'external_source', 'ai_composed', 'user_created'] },
        chapterOrSection: { type: 'string' },
        chapters: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              number: { type: 'number' },
              title: { type: 'string' },
              originalText: { type: 'string' },
              meaning: { type: 'string' },
              sourceUrl: { type: 'string' },
            },
            required: ['number', 'title', 'originalText'],
          },
        },
      },
      required: ['contentOrigin'],
    },
  },
  {
    name: 'list_nitya_entries',
    domain: 'personal_library',
    description: 'List structured Personal Nitya entries saved by the authenticated user.',
    requiresAuth: true,
    isMutating: false,
    jsonSchema: { type: 'object', properties: {} },
  },
  {
    name: 'remove_nitya_entry',
    domain: 'personal_library',
    description: 'Remove a saved Personal Nitya entry belonging to the authenticated user by entryId or title.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: {
        entryId: { type: 'string' },
        title: { type: 'string' },
      },
    },
  },
  {
    name: 'reorder_nitya_entries',
    domain: 'personal_library',
    description: 'Reorder the authenticated user’s Personal Nitya entries.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: {
        orderedIds: { type: 'array', items: { type: 'string' } },
      },
      required: ['orderedIds'],
    },
  },
];

function ok(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data) }] };
}

export function createPersonalLibraryMcpServer(actor: ActorContext): McpServer {
  const server = new McpServer({ name: 'nityadham-personal-library-mcp', version: '1.0.0' });
  const uid = () => {
    if (!actor.userId) throw new Error('Authentication required for personal library tools');
    return actor.userId;
  };

  server.tool('save_prayer', 'Bookmark a verified archive scripture and mirror into Personal Nitya', { scriptureSlug: z.string(), note: z.string().optional() }, async ({ scriptureSlug, note }) => {
    const userId = uid();
    const res = await saveNityaEntry(userId, {
      scriptureSlug,
      contentOrigin: 'archive',
      contentType: 'prayer',
      meaning: undefined,
      collectionName: 'general',
    });
    if (res.error) return ok({ saved: false, alreadyExists: false, error: res.error });
    if (note) {
      const db = getDb();
      await db.query(
        `UPDATE bookmarks SET note = $1 WHERE user_id = $2 AND scripture_slug = $3 AND verse_number = 0`,
        [note, userId, scriptureSlug]
      );
    }
    return ok({
      saved: res.saved,
      alreadyExists: res.alreadyExists,
      scriptureSlug,
      title: res.entry?.title,
      entryId: res.entry?.id,
      verificationStatus: res.entry?.verification_status,
      href: '/nitya',
    });
  });

  server.tool('remove_prayer', 'Remove a bookmark', { scriptureSlug: z.string() }, async ({ scriptureSlug }) => {
    const userId = uid();
    const db = getDb();
    await db.query('DELETE FROM bookmarks WHERE user_id = $1 AND scripture_slug = $2', [userId, scriptureSlug]);
    return ok({ removed: true, scriptureSlug });
  });

  server.tool(
    'create_playlist',
    'Create a playlist',
    { name: z.string().min(1), collectionType: z.enum(['pratah', 'sandhya', 'night', 'weekday', 'festival', 'custom']).default('custom') },
    async ({ name, collectionType }) => {
      const userId = uid();
      const db = getDb();
      const id = newId();
      await db.query('INSERT INTO playlists (id, user_id, name, collection_type) VALUES ($1,$2,$3,$4)', [id, userId, name, collectionType]);
      return ok({ id, name, collectionType });
    }
  );

  server.tool('update_playlist', 'Add scripture to playlist', { playlistId: z.string(), scriptureSlug: z.string() }, async ({ playlistId, scriptureSlug }) => {
    const userId = uid();
    const db = getDb();
    const pl = await db.query<{ id: string }>('SELECT id FROM playlists WHERE id = $1 AND user_id = $2', [playlistId, userId]);
    if (!pl.rows[0]) return ok({ error: 'Playlist not found or access denied' });
    const sc = await db.query<{ id: string; title: string }>('SELECT id, title FROM scriptures WHERE slug = $1', [scriptureSlug]);
    if (!sc.rows[0]) return ok({ error: 'Scripture not found' });
    await db.query(
      `INSERT INTO playlist_items (id, playlist_id, scripture_id, scripture_slug, title_snapshot, position)
       VALUES ($1,$2,$3,$4,$5,(SELECT COALESCE(MAX(position)+1,0) FROM playlist_items WHERE playlist_id = $2))`,
      [newId(), playlistId, sc.rows[0].id, scriptureSlug, sc.rows[0].title]
    );
    return ok({ updated: true, playlistId, scriptureSlug });
  });

  server.tool('get_playlists', 'List user playlists', {}, async () => {
    const userId = uid();
    const db = getDb();
    const res = await db.query('SELECT id, name, collection_type, updated_at FROM playlists WHERE user_id = $1 ORDER BY updated_at DESC', [userId]);
    return ok({ playlists: res.rows });
  });

  server.tool(
    'create_routine',
    'Create a spiritual routine',
    {
      name: z.string().min(1),
      scheduleType: z.enum(['daily', 'weekday', 'weekly', 'festival', 'custom']).default('daily'),
      estimatedMinutes: z.number().int().min(1).max(240).default(15),
      steps: z
        .array(z.object({ title: z.string(), scriptureSlug: z.string().optional(), durationMinutes: z.number().int().default(5) }))
        .default([]),
    },
    async ({ name, scheduleType, estimatedMinutes, steps }) => {
      const userId = uid();
      const db = getDb();
      const id = newId();
      await db.transaction(async (tx) => {
        await tx.query(
          'INSERT INTO routines (id, user_id, name, schedule_type, estimated_minutes) VALUES ($1,$2,$3,$4,$5)',
          [id, userId, name, scheduleType, estimatedMinutes]
        );
        for (let i = 0; i < steps.length; i++) {
          const st = steps[i]!;
          const sc = st.scriptureSlug
            ? await tx.query<{ id: string }>('SELECT id FROM scriptures WHERE slug = $1 LIMIT 1', [st.scriptureSlug])
            : { rows: [] as Array<{ id: string }> };
          await tx.query(
            `INSERT INTO routine_steps (id, routine_id, position, step_type, title, scripture_id, scripture_slug, duration_minutes)
             VALUES ($1,$2,$3,'scripture',$4,$5,$6,$7)`,
            [newId(), id, i, st.title, sc.rows[0]?.id ?? null, st.scriptureSlug ?? null, st.durationMinutes]
          );
        }
      });
      return ok({ id, name, scheduleType, stepCount: steps.length });
    }
  );

  server.tool(
    'update_routine',
    'Update a routine',
    { routineId: z.string(), name: z.string().optional(), isActive: z.boolean().optional() },
    async ({ routineId, name, isActive }) => {
      const userId = uid();
      const db = getDb();
      await db.query(
        'UPDATE routines SET name = COALESCE($1, name), is_active = COALESCE($2, is_active), updated_at = NOW() WHERE id = $3 AND user_id = $4',
        [name ?? null, isActive ?? null, routineId, userId]
      );
      return ok({ updated: true, routineId });
    }
  );

  server.tool(
    'save_nitya_entry',
    'Save a structured entry into Personal Nitya with strict provenance and duplicate prevention.',
    {
      title: z.string().max(200).optional(),
      collectionName: z.string().max(60).optional(),
      contentType: z.enum(['scripture', 'prayer', 'mantra', 'stuti', 'chapter', 'reflection']).optional(),
      scriptureSlug: z.string().max(120).optional(),
      originalText: z.string().max(120_000).optional(),
      transliteration: z.string().max(120_000).optional(),
      meaning: z.string().max(120_000).optional(),
      languageCode: z.enum(['en', 'hi', 'hinglish', 'sa']).optional(),
      sourceName: z.string().max(200).optional(),
      sourceUrl: z.string().url().optional(),
      attribution: z.string().max(500).optional(),
      contentOrigin: z.enum(['archive', 'external_source', 'ai_composed', 'user_created']),
      chapterOrSection: z.string().max(160).optional(),
      chapters: z
        .array(
          z.object({
            number: z.number().int().min(1).max(200),
            title: z.string().min(1).max(200),
            originalText: z.string().max(24_000),
            meaning: z.string().max(24_000).optional(),
            sourceUrl: z.string().url().optional(),
          })
        )
        .max(30)
        .optional(),
    },
    async (args) => {
      const userId = uid();
      const result = await saveNityaEntry(userId, args);
      if (result.error) {
        return ok({ saved: false, alreadyExists: false, error: result.error });
      }
      return ok({
        saved: result.saved,
        alreadyExists: result.alreadyExists,
        href: result.href,
        entry: result.entry
          ? {
              id: result.entry.id,
              title: result.entry.title,
              contentType: result.entry.content_type,
              contentOrigin: result.entry.content_origin,
              verificationStatus: result.entry.verification_status,
              sourceName: result.entry.source_name,
              sourceUrl: result.entry.source_url,
              chapterOrSection: result.entry.chapter_or_section,
              chapterCount: result.entry.chapters_json.length,
              scriptureSlug: result.entry.scripture_slug,
            }
          : null,
      });
    }
  );

  server.tool('list_nitya_entries', 'List saved Personal Nitya entries for the authenticated user.', {}, async () => {
    const userId = uid();
    const items = await listNityaEntries(userId);
    return ok({
      count: items.length,
      entries: items.map((e) => ({
        id: e.id,
        title: e.title,
        collectionName: e.collection_name,
        contentType: e.content_type,
        contentOrigin: e.content_origin,
        verificationStatus: e.verification_status,
        chapterOrSection: e.chapter_or_section,
        chapterCount: e.chapters_json.length,
        sourceName: e.source_name,
        sourceUrl: e.source_url,
        scriptureSlug: e.scripture_slug,
        displayOrder: e.display_order,
      })),
    });
  });

  server.tool(
    'remove_nitya_entry',
    'Remove a Personal Nitya entry owned by the authenticated user.',
    { entryId: z.string().optional(), title: z.string().optional() },
    async ({ entryId, title }) => {
      const userId = uid();
      return ok(await removeNityaEntry(userId, { entryId, title }));
    }
  );

  server.tool(
    'reorder_nitya_entries',
    'Reorder Personal Nitya entries owned by the authenticated user.',
    { orderedIds: z.array(z.string()).min(1) },
    async ({ orderedIds }) => {
      const userId = uid();
      return ok(await reorderNityaEntries(userId, orderedIds));
    }
  );

  return server;
}
