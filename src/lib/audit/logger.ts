import { getDb } from '@/lib/db/client';
import { newId } from '@/lib/security/password';
import { redactObjectSecrets } from '@/lib/security/sanitize';

export interface AuditLogInput {
  actorType: 'admin' | 'user' | 'system' | 'guest';
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  targetEntity: string;
  targetId?: string | null;
  result: 'success' | 'denied' | 'failure' | 'conflict';
  reason?: string | null;
  bulkJobId?: string | null;
  correlationId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

export async function writeAuditLog(input: AuditLogInput): Promise<string> {
  const id = newId();
  try {
    const db = getDb();
    const safeMetadata = redactObjectSecrets(input.metadata ?? {});
    await db.query(
      `INSERT INTO audit_logs (
        id, actor_type, actor_id, actor_email, action, target_entity, target_id,
        result, reason, bulk_job_id, correlation_id, metadata, ip_address
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13)`,
      [
        id,
        input.actorType,
        input.actorId ?? null,
        input.actorEmail ?? null,
        input.action,
        input.targetEntity,
        input.targetId ?? null,
        input.result,
        input.reason ?? null,
        input.bulkJobId ?? null,
        input.correlationId ?? newId(),
        JSON.stringify(safeMetadata),
        input.ipAddress ?? null,
      ]
    );
  } catch (err) {
    console.error('[AUDIT_LOG_ERROR]', err);
  }
  return id;
}
