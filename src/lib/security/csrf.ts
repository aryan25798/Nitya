export function verifyCsrfOrigin(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

  const allowedEnv = (process.env.CSRF_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const host = req.headers.get('host');
  const origin = req.headers.get('origin');

  if (origin) {
    try {
      const originUrl = new URL(origin);
      if (host && originUrl.host === host) return true;
      return allowedEnv.includes(origin);
    } catch {
      return false;
    }
  }

  // Fallback defense when Origin header is omitted by browser privacy policies
  const fetchSite = req.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') {
    return false;
  }

  const referer = req.headers.get('referer');
  if (referer) {
    try {
      const refUrl = new URL(referer);
      if (host && refUrl.host === host) return true;
      return allowedEnv.includes(refUrl.origin);
    } catch {
      return false;
    }
  }

  // Allow non-browser API clients (curl, server-to-server, tests) without Origin/Referer/cross-site headers
  return true;
}
