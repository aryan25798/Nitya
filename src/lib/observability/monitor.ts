import { redactSecrets } from '@/lib/security/sanitize';
import { getRateLimitBackend } from '@/lib/security/rate-limit';

declare global {
  // eslint-disable-next-line no-var
  var __nityadhamErrorCount: number | undefined;
}

function bumpErrorCount(): number {
  globalThis.__nityadhamErrorCount = (globalThis.__nityadhamErrorCount ?? 0) + 1;
  return globalThis.__nityadhamErrorCount;
}

export function getRuntimeTelemetry() {
  const mem = process.memoryUsage();
  return {
    uptimeSeconds: Math.round(process.uptime()),
    memoryRssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
    errorCount: globalThis.__nityadhamErrorCount ?? 0,
    rateLimitBackend: getRateLimitBackend(),
    nodeVersion: process.version,
  };
}

export async function reportError(
  error: unknown,
  context: Record<string, string | number | boolean | undefined> = {}
): Promise<void> {
  const totalErrors = bumpErrorCount();
  const message = redactSecrets(error instanceof Error ? error.message : String(error));
  const name = error instanceof Error ? error.name : 'Error';

  const payload = {
    level: 'error',
    service: 'nityadham',
    name,
    message: message.slice(0, 500),
    totalErrors,
    context,
    timestamp: new Date().toISOString(),
  };

  console.error(JSON.stringify(payload));

  const webhookUrl = process.env.ERROR_ALERT_WEBHOOK_URL?.trim();
  if (!webhookUrl) return;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `[NityaDham Error] ${name}: ${payload.message}`,
        ...payload,
      }),
      signal: controller.signal,
    });
  } catch {
    // Never throw from error reporter
  } finally {
    clearTimeout(timer);
  }
}
