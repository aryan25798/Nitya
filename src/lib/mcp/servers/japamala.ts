import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { newId } from '@/lib/security/password';
import type { ActorContext, McpToolMetadata } from '../types';

export const JAPAMALA_TOOLS_META: McpToolMetadata[] = [
  {
    name: 'record_session',
    domain: 'japamala',
    description: 'Record a completed or partial Japamala chanting session.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: {
        mantraName: { type: 'string' },
        beadCount: { type: 'number' },
        completedMalas: { type: 'number' },
        durationSeconds: { type: 'number' },
      },
      required: ['beadCount'],
    },
  },
  {
    name: 'get_history',
    domain: 'japamala',
    description: 'Get recent Japamala chanting history.',
    requiresAuth: true,
    isMutating: false,
    jsonSchema: { type: 'object', properties: { limit: { type: 'number' } } },
  },
  {
    name: 'get_goals',
    domain: 'japamala',
    description: 'Get the user’s daily Japamala goal and preferred mantra.',
    requiresAuth: true,
    isMutating: false,
    jsonSchema: { type: 'object', properties: {} },
  },
  {
    name: 'update_progress',
    domain: 'japamala',
    description: 'Update the user’s daily Japamala target.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: { dailyMalas: { type: 'number' }, preferredMantra: { type: 'string' } },
      required: ['dailyMalas'],
    },
  },
];

function ok(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data) }] };
}

export function createJapamalaMcpServer(actor: ActorContext): McpServer {
  const server = new McpServer({ name: 'nityadham-japamala-mcp', version: '1.0.0' });
  const uid = () => {
    if (!actor.userId) throw new Error('Authentication required for Japamala tools');
    return actor.userId;
  };

  server.tool(
    'record_session',
    'Record a Japamala session',
    {
      mantraName: z.string().default('Om Namah Shivaya'),
      beadCount: z.number().int().min(0),
      completedMalas: z.number().int().min(0).optional(),
      durationSeconds: z.number().int().min(0).default(0),
    },
    async ({ mantraName, beadCount, completedMalas, durationSeconds }) => {
      const userId = uid();
      const db = getDb();
      const malas = completedMalas ?? Math.floor(beadCount / 108);
      const id = newId();
      await db.query(
        `INSERT INTO japamala_sessions (id, user_id, client_session_id, mantra_name, bead_count, completed_malas, duration_seconds, session_date)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [id, userId, `mcp_${id}`, mantraName, beadCount, malas, durationSeconds, new Date().toISOString().slice(0, 10)]
      );
      return ok({ recorded: true, id, mantraName, beadCount, completedMalas: malas });
    }
  );

  server.tool('get_history', 'Get Japamala history', { limit: z.number().int().min(1).max(30).default(10) }, async ({ limit }) => {
    const userId = uid();
    const db = getDb();
    const res = await db.query(
      `SELECT mantra_name, bead_count, completed_malas, duration_seconds, session_date
       FROM japamala_sessions WHERE user_id = $1 ORDER BY session_date DESC LIMIT $2`,
      [userId, limit]
    );
    return ok({ sessions: res.rows });
  });

  server.tool('get_goals', 'Get Japamala goals', {}, async () => {
    const userId = uid();
    const db = getDb();
    const res = await db.query('SELECT daily_malas, preferred_mantra FROM japamala_goals WHERE user_id = $1 LIMIT 1', [userId]);
    return ok(res.rows[0] ?? { daily_malas: 1, preferred_mantra: 'Om Namah Shivaya' });
  });

  server.tool('update_progress', 'Update Japamala daily goal', { dailyMalas: z.number().int().min(1).max(108), preferredMantra: z.string().optional() }, async ({ dailyMalas, preferredMantra }) => {
    const userId = uid();
    const db = getDb();
    await db.query(
      `INSERT INTO japamala_goals (id, user_id, daily_malas, preferred_mantra, updated_at)
       VALUES ($1,$2,$3,$4,NOW())
       ON CONFLICT (user_id) DO UPDATE SET daily_malas = EXCLUDED.daily_malas, preferred_mantra = COALESCE($5, japamala_goals.preferred_mantra), updated_at = NOW()`,
      [newId(), userId, dailyMalas, preferredMantra || 'Om Namah Shivaya', preferredMantra ?? null]
    );
    return ok({ updated: true, dailyMalas });
  });

  return server;
}
