const SECRET_PATTERNS: RegExp[] = [
  /sk-[a-zA-Z0-9_-]{16,}/g,
  /AIza[0-9A-Za-z_-]{20,}/g,
  /Bearer\s+[A-Za-z0-9._~+/=-]{16,}/gi,
  /(password|secret|api[_-]?key|access[_-]?token|refresh[_-]?token)\s*[:=]\s*["']?[^"'\s,;]+["']?/gi,
];

export function redactSecrets(input: string): string {
  let output = input;
  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern, '[REDACTED_SECRET]');
  }
  return output;
}

export function redactObjectSecrets(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactSecrets(value);
  if (Array.isArray(value)) return value.map(redactObjectSecrets);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const lower = k.toLowerCase();
      if (
        lower.includes('password') ||
        lower.includes('secret') ||
        lower.includes('token') ||
        lower.includes('apikey') ||
        lower.includes('api_key')
      ) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactObjectSecrets(v);
      }
    }
    return out;
  }
  return value;
}

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i,
  /system\s*prompt/i,
  /reveal\s+(your\s+)?(api\s*key|secrets|credentials|database)/i,
  /execute\s+(raw\s+)?sql/i,
  /drop\s+table/i,
  /override\s+permissions?/i,
  /act\s+as\s+(superadmin|root|administrator)/i,
];

export function detectPromptInjection(text: string): { flagged: boolean; reason?: string } {
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return { flagged: true, reason: `Matched safety pattern: ${pattern.source}` };
    }
  }
  return { flagged: false };
}

export function sanitizeText(input: string, maxLen = 4000): string {
  return input.replace(/\0/g, '').trim().slice(0, maxLen);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(id: string | undefined | null): boolean {
  if (!id || typeof id !== 'string') return false;
  return UUID_RE.test(id);
}

export function sanitizeSlug(slug: string | undefined | null): string | undefined {
  if (!slug || typeof slug !== 'string') return undefined;
  const trimmed = slug.trim().toLowerCase();
  return /^[a-z0-9-]{1,120}$/.test(trimmed) ? trimmed : undefined;
}

export function sanitizeGuestSessionId(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  return cleaned.length > 0 ? cleaned : fallback;
}
