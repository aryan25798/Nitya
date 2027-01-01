import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { newId } from '@/lib/security/password';
import type { ActorContext, McpToolMetadata } from '../types';

export const REMINDER_TOOLS_META: McpToolMetadata[] = [
  {
    name: 'create_reminder',
    domain: 'reminder',
    description: 'Create a daily prayer or routine reminder for the authenticated user.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        timeOfDay: { type: 'string', description: '24-hour HH:MM format e.g. 07:00' },
        scriptureSlug: { type: 'string' },
      },
      required: ['title', 'timeOfDay'],
    },
  },
  {
    name: 'get_reminders',
    domain: 'reminder',
    description: 'List active reminders for the authenticated user.',
    requiresAuth: true,
    isMutating: false,
    jsonSchema: { type: 'object', properties: {} },
  },
  {
    name: 'update_reminder',
    domain: 'reminder',
    description: 'Update reminder time or status.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: {
        reminderId: { type: 'string' },
        timeOfDay: { type: 'string' },
        status: { type: 'string', enum: ['active', 'paused'] },
      },
      required: ['reminderId'],
    },
  },
  {
    name: 'cancel_reminder',
    domain: 'reminder',
    description: 'Cancel a reminder.',
    requiresAuth: true,
    isMutating: true,
    jsonSchema: {
      type: 'object',
      properties: { reminderId: { type: 'string' } },
      required: ['reminderId'],
    },
  },
];

function ok(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data) }] };
}

export function createReminderMcpServer(actor: ActorContext): McpServer {
  const server = new McpServer({ name: 'nityadham-reminder-mcp', version: '1.0.0' });
  const uid = () => {
    if (!actor.userId) throw new Error('Authentication required for reminder tools');
    return actor.userId;
  };

  server.tool(
    'create_reminder',
    'Create a reminder',
    { title: z.string().min(1), timeOfDay: z.string().regex(/^\d{2}:\d{2}$/), scriptureSlug: z.string().optional() },
    async ({ title, timeOfDay, scriptureSlug }) => {
      const userId = uid();
      const db = getDb();
      const id = newId();
      await db.query(
        `INSERT INTO reminders (id, user_id, title, scripture_slug, time_of_day, status) VALUES ($1,$2,$3,$4,$5,'active')`,
        [id, userId, title, scriptureSlug ?? null, timeOfDay]
      );
      return ok({ id, title, timeOfDay, status: 'active' });
    }
  );

  server.tool('get_reminders', 'List reminders', {}, async () => {
    const userId = uid();
    const db = getDb();
    const res = await db.query(
      `SELECT id, title, scripture_slug, time_of_day, status FROM reminders WHERE user_id = $1 AND status <> 'cancelled' ORDER BY time_of_day ASC`,
      [userId]
    );
    return ok({ reminders: res.rows });
  });

  server.tool(
    'update_reminder',
    'Update reminder',
    { reminderId: z.string(), timeOfDay: z.string().regex(/^\d{2}:\d{2}$/).optional(), status: z.enum(['active', 'paused']).optional() },
    async ({ reminderId, timeOfDay, status }) => {
      const userId = uid();
      const db = getDb();
      await db.query(
        `UPDATE reminders SET time_of_day = COALESCE($1, time_of_day), status = COALESCE($2, status), updated_at = NOW() WHERE id = $3 AND user_id = $4`,
        [timeOfDay ?? null, status ?? null, reminderId, userId]
      );
      return ok({ updated: true, reminderId });
    }
  );

  server.tool('cancel_reminder', 'Cancel reminder', { reminderId: z.string() }, async ({ reminderId }) => {
    const userId = uid();
    const db = getDb();
    await db.query(`UPDATE reminders SET status = 'cancelled', updated_at = NOW() WHERE id = $1 AND user_id = $2`, [reminderId, userId]);
    return ok({ cancelled: true, reminderId });
  });

  return server;
}
