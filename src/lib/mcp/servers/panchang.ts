import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { normalizeMultilingualQuery } from '@/lib/i18n/search';
import { calculatePanchang } from '@/lib/panchang/calculator';
import { CITY_PRESETS } from '@/lib/panchang/cities';
import type { McpToolMetadata } from '../types';

export const PANCHANG_TOOLS_META: McpToolMetadata[] = [
  {
    name: 'get_daily_panchang',
    domain: 'panchang',
    description: 'Get astronomical daily Panchang for a date and city.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: { date: { type: 'string' }, city: { type: 'string' } },
    },
  },
  {
    name: 'get_tithi',
    domain: 'panchang',
    description: 'Get the lunar tithi and paksha for a date.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: { date: { type: 'string' }, city: { type: 'string' } },
    },
  },
  {
    name: 'get_nakshatra',
    domain: 'panchang',
    description: 'Get the lunar nakshatra for a date.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: { date: { type: 'string' }, city: { type: 'string' } },
    },
  },
  {
    name: 'get_festival',
    domain: 'panchang',
    description: 'Lookup festival details and recommended prayers by name or slug.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
    },
  },
  {
    name: 'get_upcoming_observances',
    domain: 'panchang',
    description: 'List upcoming festivals, Ekadashis, Purnimas, and vrats.',
    requiresAuth: false,
    isMutating: false,
    jsonSchema: {
      type: 'object',
      properties: { category: { type: 'string' }, limit: { type: 'number' } },
    },
  },
];

function ok(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data) }] };
}

function resolveCity(city?: string) {
  const preset = CITY_PRESETS.find((c) => c.name.toLowerCase() === (city || 'New Delhi').toLowerCase());
  return preset ?? CITY_PRESETS[0]!;
}

export function createPanchangMcpServer(): McpServer {
  const server = new McpServer({ name: 'nityadham-panchang-mcp', version: '1.0.0' });

  server.tool('get_daily_panchang', 'Get daily Panchang', { date: z.string().optional(), city: z.string().optional() }, async ({ date, city }) => {
    const c = resolveCity(city);
    return ok(calculatePanchang({ date: date || new Date().toISOString().slice(0, 10), city: c.name, latitude: c.latitude, longitude: c.longitude, timezone: c.timezone }));
  });

  server.tool('get_tithi', 'Get tithi', { date: z.string().optional(), city: z.string().optional() }, async ({ date, city }) => {
    const c = resolveCity(city);
    const p = calculatePanchang({ date: date || new Date().toISOString().slice(0, 10), city: c.name, latitude: c.latitude, longitude: c.longitude, timezone: c.timezone });
    return ok({ date: p.date, city: p.city, tithi: p.tithi, paksha: p.paksha, observances: p.specialObservances, sourceInfo: p.sourceInfo });
  });

  server.tool('get_nakshatra', 'Get nakshatra', { date: z.string().optional(), city: z.string().optional() }, async ({ date, city }) => {
    const c = resolveCity(city);
    const p = calculatePanchang({ date: date || new Date().toISOString().slice(0, 10), city: c.name, latitude: c.latitude, longitude: c.longitude, timezone: c.timezone });
    return ok({ date: p.date, city: p.city, nakshatra: p.nakshatra, yoga: p.yoga, karana: p.karana, sourceInfo: p.sourceInfo });
  });

  server.tool('get_festival', 'Lookup festival in Hindi, Hinglish, English, or Sanskrit', { query: z.string().min(1), language: z.enum(['hi', 'hinglish', 'en', 'sa']).optional() }, async ({ query, language }) => {
    const db = getDb();
    const nq = normalizeMultilingualQuery(query);
    const terms = nq.terms.length > 0 ? nq.terms : [query];
    const params: unknown[] = [];
    const parts: string[] = [];
    for (const t of terms) {
      params.push(`%${t}%`);
      const idx = params.length;
      parts.push(`(name ILIKE $${idx} OR slug ILIKE $${idx} OR category ILIKE $${idx} OR search_aliases::text ILIKE $${idx})`);
    }
    const res = await db.query(
      `SELECT slug, name, festival_date, category, deity, tithi_name, description, observance_notes, recommended_scripture_slugs
       FROM festivals WHERE publication_status = 'published' AND (${parts.join(' OR ')})
       ORDER BY festival_date ASC LIMIT 5`,
      params
    );
    return ok({ requestedLanguage: language ?? 'en', items: res.rows });
  });

  server.tool('get_upcoming_observances', 'Upcoming festivals and vrats', { category: z.string().optional(), limit: z.number().int().min(1).max(20).default(6) }, async ({ category, limit }) => {
    const db = getDb();
    const params: unknown[] = [new Date().toISOString().slice(0, 10)];
    let cat = '';
    if (category) {
      params.push(category);
      cat = `AND category = $2`;
    }
    params.push(limit);
    const res = await db.query(
      `SELECT slug, name, festival_date, category, deity, tithi_name, recommended_scripture_slugs
       FROM festivals WHERE publication_status = 'published' AND festival_date >= $1 ${cat}
       ORDER BY festival_date ASC LIMIT $${params.length}`,
      params
    );
    return ok({ items: res.rows });
  });

  return server;
}
