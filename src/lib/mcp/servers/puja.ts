import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import type { McpToolMetadata } from '../types';

export const PUJA_TOOLS_META: McpToolMetadata[] = [
  {
    name: 'search_puja_guides',
    domain: 'puja',
    description: 'Search guided Puja Vidhi entries by deity or name.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: { type: 'object', properties: { query: { type: 'string' } } },
  },
  {
    name: 'get_puja_details',
    domain: 'puja',
    description: 'Get full overview, preparation, and variations for a puja guide.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] },
  },
  {
    name: 'get_materials',
    domain: 'puja',
    description: 'Get the Samagri materials checklist for a puja.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] },
  },
  {
    name: 'get_ritual_steps',
    domain: 'puja',
    description: 'Get ordered ritual steps for a puja guide.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] },
  },
  {
    name: 'get_verified_mantras',
    domain: 'puja',
    description: 'Get verified mantras associated with a puja guide.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] },
  },
];

function ok(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data) }] };
}

export function createPujaMcpServer(): McpServer {
  const server = new McpServer({ name: 'nityadham-puja-mcp', version: '1.0.0' });

  server.tool('search_puja_guides', 'Search puja guides', { query: z.string().optional() }, async ({ query }) => {
    const db = getDb();
    const res = query
      ? await db.query(`SELECT slug, title, deity, duration_minutes, difficulty FROM puja_guides WHERE publication_status = 'published' AND (title ILIKE $1 OR deity ILIKE $1) ORDER BY title ASC`, [`%${query}%`])
      : await db.query(`SELECT slug, title, deity, duration_minutes, difficulty FROM puja_guides WHERE publication_status = 'published' ORDER BY title ASC`);
    return ok({ items: res.rows });
  });

  server.tool('get_puja_details', 'Get puja details', { slug: z.string() }, async ({ slug }) => {
    const db = getDb();
    const res = await db.query(`SELECT slug, title, deity, duration_minutes, difficulty, overview, preparation, regional_variations, completion_checklist, source_info FROM puja_guides WHERE slug = $1 AND publication_status = 'published' LIMIT 1`, [slug]);
    return ok(res.rows[0] ?? { error: 'Puja guide not found' });
  });

  server.tool('get_materials', 'Get puja samagri', { slug: z.string() }, async ({ slug }) => {
    const db = getDb();
    const res = await db.query<{ title: string; samagri: unknown }>(`SELECT title, samagri FROM puja_guides WHERE slug = $1 AND publication_status = 'published' LIMIT 1`, [slug]);
    return ok(res.rows[0] ?? { error: 'Puja guide not found' });
  });

  server.tool('get_ritual_steps', 'Get puja steps', { slug: z.string() }, async ({ slug }) => {
    const db = getDb();
    const res = await db.query(
      `SELECT st.step_number, st.title, st.instruction, st.duration_minutes
       FROM puja_steps st JOIN puja_guides p ON p.id = st.puja_id
       WHERE p.slug = $1 AND p.publication_status = 'published' ORDER BY st.step_number ASC`,
      [slug]
    );
    return ok({ slug, steps: res.rows });
  });

  server.tool('get_verified_mantras', 'Get puja mantras', { slug: z.string() }, async ({ slug }) => {
    const db = getDb();
    const res = await db.query(
      `SELECT st.step_number, st.title, st.mantra_text, st.mantra_transliteration, st.mantra_meaning
       FROM puja_steps st JOIN puja_guides p ON p.id = st.puja_id
       WHERE p.slug = $1 AND p.publication_status = 'published' AND st.mantra_text IS NOT NULL
       ORDER BY st.step_number ASC`,
      [slug]
    );
    return ok({ slug, mantras: res.rows });
  });

  return server;
}
