import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMemoryDb, setDbForTests } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { hashPassword, newId } from '@/lib/security/password';
import { ALL_PERMISSIONS, ROLE_PERMISSION_MAP } from '@/lib/security/rbac';
import { ALL_MCP_TOOLS, executeMcpTool } from '@/lib/mcp/host';
import { createBulkJob, processBulkJob, retryFailedBulkItems } from '@/lib/bulk/engine';
import { OpenAIProvider } from '@/lib/ai/providers/openai';
import { GeminiProvider } from '@/lib/ai/providers/gemini';
import type { DbClient } from '@/lib/db/types';

let db: DbClient;
let superadminId: string;
let superadminRoleId: string;
let bulkDeletePermId: string;
let testUserId: string;

beforeAll(async () => {
  db = createMemoryDb();
  setDbForTests(db);
  await runMigrations(db, false);

  // Seed permissions & superadmin role
  const permMap = new Map<string, string>();
  for (const p of ALL_PERMISSIONS) {
    const pid = newId();
    await db.query('INSERT INTO admin_permissions (id, code, category, description) VALUES ($1,$2,$3,$4)', [pid, p.code, p.category, p.description]);
    permMap.set(p.code, pid);
  }
  bulkDeletePermId = permMap.get('bulk.delete')!;
  superadminRoleId = newId();
  await db.query('INSERT INTO admin_roles (id, name, display_name, is_system) VALUES ($1,$2,$3,TRUE)', [superadminRoleId, 'superadmin', 'Superadmin']);
  for (const code of ROLE_PERMISSION_MAP.superadmin!) {
    await db.query('INSERT INTO admin_role_permissions (role_id, permission_id) VALUES ($1,$2)', [superadminRoleId, permMap.get(code)!]);
  }
  superadminId = newId();
  await db.query(
    `INSERT INTO admin_users (id, email, password_hash, display_name, role_id, status) VALUES ($1,'sa@test.org',$2,'SA',$3,'active')`,
    [superadminId, hashPassword('Pass1234!'), superadminRoleId]
  );

  // Seed test user
  testUserId = newId();
  await db.query(`INSERT INTO users (id, email, password_hash, status) VALUES ($1,'devotee@test.org',$2,'active')`, [testUserId, hashPassword('User1234!')]);

  // Seed 1 scripture & 1 festival & 1 puja
  const scId = newId();
  await db.query(
    `INSERT INTO scriptures (id, slug, title, category, deity, original_language, verification_status, publication_status)
     VALUES ($1,'hanuman-chalisa','Hanuman Chalisa','chalisa','Hanuman','Awadhi','published','published')`,
    [scId]
  );
  await db.query(
    `INSERT INTO scripture_verses (id, scripture_id, verse_number, original_text, provenance)
     VALUES ($1,$2,1,'श्रीगुरु चरन सरोज रज','traditional_verified')`,
    [newId(), scId]
  );
  await db.query(
    `INSERT INTO festivals (id, slug, name, festival_date, category, description, publication_status)
     VALUES ($1,'diwali-2027','Deepavali','2027-10-29','festival','Festival of lights','published')`,
    [newId()]
  );
  await db.query(
    `INSERT INTO puja_guides (id, slug, title, deity, overview, preparation, samagri, publication_status)
     VALUES ($1,'ganesh-puja','Ganesh Puja','Ganesha','Obstacle remover puja','Clean altar','["Durva","Modak"]'::jsonb,'published')`,
    [newId()]
  );
  for (const domain of ['scripture', 'personal_library', 'panchang', 'japamala', 'puja', 'reminder']) {
    await db.query(
      `INSERT INTO mcp_server_registry (id, domain, display_name, description, is_enabled) VALUES ($1,$2,$2,'test',TRUE)`,
      [newId(), domain]
    );
  }
});

afterAll(async () => {
  await db.close();
  setDbForTests(undefined);
});

describe('Integration: Audit Log Immutability Trigger', () => {
  it('blocks UPDATE and DELETE on audit_logs via PostgreSQL trigger', async () => {
    const id = newId();
    await db.query(
      `INSERT INTO audit_logs (id, actor_type, action, target_entity, result) VALUES ($1,'admin','test.action','test','success')`,
      [id]
    );
    await expect(db.query(`UPDATE audit_logs SET action = 'tampered' WHERE id = $1`, [id])).rejects.toThrow(/immutable/);
    await expect(db.query(`DELETE FROM audit_logs WHERE id = $1`, [id])).rejects.toThrow(/immutable/);
  });
});

describe('Integration: MCP Server Registry (6 domains, 31 tools)', () => {
  it('registers all 31 schema-validated tools across 6 domains', () => {
    expect(ALL_MCP_TOOLS.length).toBe(31);
    const domains = new Set(ALL_MCP_TOOLS.map((t) => t.domain));
    expect(domains.size).toBe(6);
  });

  it('executes Scripture, Panchang, and Puja MCP tools for authenticated users via InMemoryTransport', async () => {
    const actor = { actorType: 'user' as const, userId: testUserId, correlationId: newId() };
    const s = await executeMcpTool({ toolName: 'search_scriptures', arguments: { query: 'Hanuman' }, actor });
    expect(s.ok).toBe(true);
    expect(JSON.stringify(s.data)).toContain('hanuman-chalisa');

    const p = await executeMcpTool({ toolName: 'get_daily_panchang', arguments: { date: '2027-01-14', city: 'New Delhi' }, actor });
    expect(p.ok).toBe(true);
    expect(JSON.stringify(p.data)).toContain('tithi');

    const pj = await executeMcpTool({ toolName: 'get_materials', arguments: { slug: 'ganesh-puja' }, actor });
    expect(pj.ok).toBe(true);
    expect(JSON.stringify(pj.data)).toContain('Durva');
  });

  it('denies MCP tools without an authenticated user or admin identity and allows them for users', async () => {
    const unauthRes = await executeMcpTool({
      toolName: 'create_playlist',
      arguments: { name: 'Unauth Attempt', collectionType: 'pratah' },
      actor: { actorType: 'user', correlationId: newId() },
    });
    expect(unauthRes.ok).toBe(false);
    expect(unauthRes.status).toBe('denied');

    const userRes = await executeMcpTool({
      toolName: 'create_playlist',
      arguments: { name: 'Morning Sadhana', collectionType: 'pratah' },
      actor: { actorType: 'user', userId: testUserId, correlationId: newId() },
    });
    expect(userRes.ok).toBe(true);
  });
});

describe('Integration: Bulk CRUD Engine (1 to 10,000 records & resilience)', () => {
  it.each([1, 10, 100, 1000, 10000])('bulk imports %i records cleanly with idempotency', async (count) => {
    const items = Array.from({ length: count }, (_, i) => ({
      slug: `bulk-${count}-${i}`,
      title: `Bulk Scripture ${count}-${i}`,
      category: 'mantra',
      original_language: 'Sanskrit',
    }));
    const key = `idem-import-${count}`;
    const { job, deduplicated } = await createBulkJob({
      idempotencyKey: key,
      operationType: 'bulk_import',
      targetEntity: 'scriptures',
      adminId: superadminId,
      adminEmail: 'sa@test.org',
      selectionSpec: { mode: 'ids', ids: [] },
      chunkSize: count >= 1000 ? 500 : count >= 100 ? 250 : 25,
      importItems: items,
    });
    expect(deduplicated).toBe(false);

    // Duplicate submission must deduplicate
    const dup = await createBulkJob({
      idempotencyKey: key,
      operationType: 'bulk_import',
      targetEntity: 'scriptures',
      adminId: superadminId,
      adminEmail: 'sa@test.org',
      selectionSpec: { mode: 'ids', ids: [] },
      importItems: items,
    });
    expect(dup.deduplicated).toBe(true);
    expect(dup.job.id).toBe(job.id);

    const done = await processBulkJob(job.id);
    expect(done.status).toBe('completed');
    expect(done.succeeded_count).toBe(count);
    expect(done.failed_count).toBe(0);
  });

  it('handles partial failures, pause/resume, and independent retry without duplicating succeeded items', async () => {
    const items = Array.from({ length: 10 }, (_, i) => ({
      slug: `resilience-${i}`,
      title: `Resilience Item ${i}`,
      category: 'stotram',
      original_language: 'Sanskrit',
    }));
    const { job } = await createBulkJob({
      idempotencyKey: 'idem-resilience-1',
      operationType: 'bulk_import',
      targetEntity: 'scriptures',
      adminId: superadminId,
      adminEmail: 'sa@test.org',
      selectionSpec: { mode: 'ids', ids: [] },
      chunkSize: 5,
      importItems: items,
    });

    // Pause after 1 chunk with simulated failure on index 2
    const paused = await processBulkJob(job.id, { maxChunks: 1, simulateFailIndexes: new Set([2]) });
    expect(paused.status).toBe('paused');
    expect(paused.succeeded_count).toBe(4);
    expect(paused.failed_count).toBe(1);

    // Resume to finish remaining chunk
    await db.query(`UPDATE bulk_jobs SET status = 'pending' WHERE id = $1`, [job.id]);
    const partial = await processBulkJob(job.id);
    expect(partial.status).toBe('partially_completed');
    expect(partial.succeeded_count).toBe(9);
    expect(partial.failed_count).toBe(1);

    // Retry ONLY failed items
    const retried = await retryFailedBulkItems(job.id);
    expect(retried).toBe(1);
    const completed = await processBulkJob(job.id);
    expect(completed.status).toBe('completed');
    expect(completed.succeeded_count).toBe(10);
    expect(completed.failed_count).toBe(0);
  });

  it('aborts bulk job if administrator loses permission mid-flight', async () => {
    const { job } = await createBulkJob({
      idempotencyKey: 'idem-revoke-test',
      operationType: 'bulk_delete',
      targetEntity: 'scriptures',
      adminId: superadminId,
      adminEmail: 'sa@test.org',
      selectionSpec: { mode: 'ids', ids: [newId()] },
      chunkSize: 1,
    });
    // Revoke bulk.delete permission before processing
    await db.query('DELETE FROM admin_role_permissions WHERE role_id = $1 AND permission_id = $2', [superadminRoleId, bulkDeletePermId]);
    const aborted = await processBulkJob(job.id);
    expect(aborted.status).toBe('failed');
    expect(aborted.error_summary).toContain('revoked');
    // Restore permission
    await db.query('INSERT INTO admin_role_permissions (role_id, permission_id) VALUES ($1,$2)', [superadminRoleId, bulkDeletePermId]);
  });
});

describe('Integration: Optimistic Locking Conflict Detection', () => {
  it('updates only when expectedVersion matches and detects stale concurrent writes', async () => {
    const id = newId();
    await db.query(
      `INSERT INTO scriptures (id, slug, title, category, original_language, version)
       VALUES ($1,'opt-lock-test','Initial Title','mantra','Sanskrit',1)`,
      [id]
    );
    const upd1 = await db.query(
      `UPDATE scriptures SET title = 'Admin A Edit', version = version + 1 WHERE id = $1 AND version = $2`,
      [id, 1]
    );
    expect(upd1.rowCount).toBe(1);

    // Stale Admin B write with version 1 must affect 0 rows
    const upd2 = await db.query(
      `UPDATE scriptures SET title = 'Admin B Stale Edit', version = version + 1 WHERE id = $1 AND version = $2`,
      [id, 1]
    );
    expect(upd2.rowCount).toBe(0);
  });
});

describe('Integration: OpenAI & Gemini Providers (local HTTP mocks)', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const url = req.url || '';
      if (url.includes('/chat/completions')) {
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => {
          const parsed = JSON.parse(body || '{}');
          if (parsed.stream) {
            res.writeHead(200, { 'Content-Type': 'text/event-stream' });
            res.write('data: {"choices":[{"delta":{"content":"Om "}}]}\n\n');
            res.write('data: {"choices":[{"delta":{"content":"Shanti"}}]}\n\n');
            res.write('data: [DONE]\n\n');
            res.end();
            return;
          }
          if (parsed.response_format) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              choices: [{ message: { content: JSON.stringify({ mantra: 'Gayatri', count: 108 }) } }],
              usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
            }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            choices: [{ message: { content: 'OpenAI mock devotional response' } }],
            usage: { prompt_tokens: 12, completion_tokens: 8, total_tokens: 20 },
          }));
        });
        return;
      }

      if (url.includes(':streamGenerateContent')) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.write('data: {"candidates":[{"content":{"parts":[{"text":"Namaste "}]}}]}\n\n');
        res.write('data: {"candidates":[{"content":{"parts":[{"text":"from Gemini"}]}}]}\n\n');
        res.end();
        return;
      }

      if (url.includes(':generateContent')) {
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => {
          const parsed = JSON.parse(body || '{}');
          const isJson = parsed.generationConfig?.responseMimeType === 'application/json';
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            candidates: [{
              content: {
                parts: [{ text: isJson ? JSON.stringify({ mantra: 'Mahamrityunjaya', count: 11 }) : 'Gemini mock devotional response' }],
              },
            }],
            usageMetadata: { promptTokenCount: 15, candidatesTokenCount: 7, totalTokenCount: 22 },
          }));
        });
        return;
      }

      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('supports OpenAI generateResponse, streamResponse, executeToolCall, generateStructuredOutput, and abort', async () => {
    const provider = new OpenAIProvider({ apiKey: 'test-key', model: 'gpt-4o-mini', baseUrl });
    const res = await provider.generateResponse({ messages: [{ role: 'user', content: 'Hello' }] });
    expect(res.content).toBe('OpenAI mock devotional response');
    expect(res.usage.totalTokens).toBe(20);

    let streamed = '';
    for await (const chunk of provider.streamResponse({ messages: [{ role: 'user', content: 'Chant' }] })) {
      if (chunk.type === 'text') streamed += chunk.delta;
    }
    expect(streamed).toBe('Om Shanti');

    const toolRes = await provider.executeToolCall(
      { messages: [{ role: 'user', content: 'Search' }] },
      { id: 'c1', name: 'search_scriptures', arguments: {} },
      { found: 1 }
    );
    expect(toolRes.content).toContain('OpenAI mock');

    const structured = await provider.generateStructuredOutput<{ mantra: string; count: number }>(
      { messages: [{ role: 'user', content: 'Give JSON' }] },
      { type: 'object' }
    );
    expect(structured).toEqual({ mantra: 'Gayatri', count: 108 });

    const abortController = new AbortController();
    abortController.abort();
    await expect(provider.generateResponse({ messages: [{ role: 'user', content: 'Hi' }], signal: abortController.signal })).rejects.toThrow();
  });

  it('supports Gemini generateResponse, streamResponse, executeToolCall, and generateStructuredOutput', async () => {
    const provider = new GeminiProvider({ apiKey: 'test-key', model: 'gemini-2.0-flash', baseUrl });
    const res = await provider.generateResponse({ messages: [{ role: 'user', content: 'Hello' }] });
    expect(res.content).toBe('Gemini mock devotional response');
    expect(res.usage.totalTokens).toBe(22);

    let streamed = '';
    for await (const chunk of provider.streamResponse({ messages: [{ role: 'user', content: 'Greet' }] })) {
      if (chunk.type === 'text') streamed += chunk.delta;
    }
    expect(streamed).toBe('Namaste from Gemini');

    const toolRes = await provider.executeToolCall(
      { messages: [{ role: 'user', content: 'Search' }] },
      { id: 'g1', name: 'get_tithi', arguments: {} },
      { tithi: 'Ekadashi' }
    );
    expect(toolRes.content).toContain('Gemini mock');

    const structured = await provider.generateStructuredOutput<{ mantra: string; count: number }>(
      { messages: [{ role: 'user', content: 'Give JSON' }] },
      { type: 'object' }
    );
    expect(structured).toEqual({ mantra: 'Mahamrityunjaya', count: 11 });
  });
});
