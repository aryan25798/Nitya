import crypto from 'node:crypto';

export function isVapidConfigured(): boolean {
  return Boolean(
    process.env.VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim() &&
      process.env.VAPID_SUBJECT?.trim()
  );
}

export function getVapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY?.trim() || null;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

/**
 * Zero-dependency RFC 8292 VAPID ES256 JWT header builder using Node crypto.
 * Note: For encrypted payload delivery (RFC 8291), trigger empty/tickle Web Push
 * when only endpoint+VAPID is configured; the Service Worker fetches latest
 * notification text securely from /api/push/subscribe.
 */
export function buildVapidAuthHeader(endpoint: string): string | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKeyPem = process.env.VAPID_PRIVATE_KEY?.trim()?.replace(/\\n/g, '\n');
  const subject = process.env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKeyPem || !subject) return null;

  const url = new URL(endpoint);
  const header = base64UrlEncode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      aud: url.origin,
      exp: Math.floor(Date.now() / 1000) + 12 * 3600,
      sub: subject,
    })
  );
  const unsigned = `${header}.${payload}`;
  const sig = crypto.sign('sha256', Buffer.from(unsigned), {
    key: privateKeyPem,
    dsaEncoding: 'ieee-p1363',
  });
  return `vapid t=${unsigned}.${base64UrlEncode(sig)}, k=${publicKey}`;
}

export async function sendTickleWebPush(endpoint: string): Promise<{ ok: boolean; status: number }> {
  const auth = buildVapidAuthHeader(endpoint);
  if (!auth) return { ok: false, status: 0 };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: auth,
      TTL: '3600',
      'Content-Length': '0',
    },
    signal: AbortSignal.timeout(5000),
  });
  return { ok: res.ok || res.status === 201, status: res.status };
}
