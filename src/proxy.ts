import { NextResponse, type NextRequest } from 'next/server';
import { verifyCsrfOrigin } from '@/lib/security/csrf';

const USER_SESSION_COOKIE = 'nd_user_session';
const ADMIN_SESSION_COOKIE = 'nd_admin_session';

const PUBLIC_PATHS = new Set([
  '/login',
  '/register',
  '/verify-email',
  '/reset-password',
  '/offline',
  '/privacy',
  '/terms',
  '/manifest.webmanifest',
  '/sw.js',
  '/favicon.ico',
  '/icon.svg',
]);

function buildContentSecurityPolicy(): string {
  const scriptSrc =
    process.env.NODE_ENV === 'production'
      ? "script-src 'self' 'unsafe-inline'"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";
  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://*.supabase.co https://api.openai.com https://generativelanguage.googleapis.com https://oauth2.googleapis.com https://openidconnect.googleapis.com",
    "media-src 'self' blob: https:",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com",
  ].join('; ');
}

function applySecurityHeaders(response: NextResponse, pathname: string): NextResponse {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
  response.headers.set('X-DNS-Prefetch-Control', 'off');
  response.headers.set('Content-Security-Policy', buildContentSecurityPolicy());

  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_COOKIES !== 'true') {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  // Never allow browser/proxy caching of Superadmin, auth, or authenticated API responses
  if (
    pathname.startsWith('/superadmin') ||
    pathname.startsWith('/api/admin') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/ai') ||
    pathname.startsWith('/api/mcp') ||
    pathname.startsWith('/api/nitya') ||
    pathname.startsWith('/api/japamala') ||
    pathname.startsWith('/api/reminders') ||
    pathname.startsWith('/api/push') ||
    pathname.startsWith('/api/cron') ||
    pathname.startsWith('/api/search') ||
    pathname.startsWith('/api/user') ||
    pathname.startsWith('/api/sync')
  ) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  }

  return response;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow Bearer-authenticated cron webhooks without browser Origin header
  const isCronWebhook =
    pathname.startsWith('/api/cron/') &&
    Boolean(request.headers.get('authorization')?.startsWith('Bearer '));

  // Enforce CSRF origin validation on all state-changing API requests
  if (pathname.startsWith('/api/') && !isCronWebhook && !verifyCsrfOrigin(request)) {
    return applySecurityHeaders(
      NextResponse.json(
        { error: 'Forbidden: cross-origin state-changing request rejected' },
        { status: 403 }
      ),
      pathname
    );
  }

  // Separate edge gate for /superadmin protected pages (real DB RBAC runs server-side)
  if (pathname.startsWith('/superadmin')) {
    if (pathname !== '/superadmin/login') {
      const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
      if (!token) {
        const loginUrl = new URL('/superadmin/login', request.url);
        loginUrl.searchParams.set('next', pathname);
        return applySecurityHeaders(NextResponse.redirect(loginUrl), pathname);
      }
    }
    return applySecurityHeaders(NextResponse.next(), pathname);
  }

  // API routes enforce their own server-side auth & return JSON 401
  if (pathname.startsWith('/api/')) {
    return applySecurityHeaders(NextResponse.next(), pathname);
  }

  // Public auth, offline shell & legal pages
  if (PUBLIC_PATHS.has(pathname)) {
    return applySecurityHeaders(NextResponse.next(), pathname);
  }

  // STRICT AUTH GATE: Every user platform page requires an active session cookie
  // (Real DB verification + email_verified=TRUE check runs in (user)/layout.tsx!)
  const userToken = request.cookies.get(USER_SESSION_COOKIE)?.value;
  if (!userToken) {
    const loginUrl = new URL('/login', request.url);
    if (pathname !== '/') loginUrl.searchParams.set('next', pathname);
    return applySecurityHeaders(NextResponse.redirect(loginUrl), pathname);
  }

  return applySecurityHeaders(NextResponse.next(), pathname);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|icons/).*)'],
};
