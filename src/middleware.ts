import { NextResponse, type NextRequest } from 'next/server';
import { verifyCsrfOrigin } from '@/lib/security/csrf';

const ADMIN_SESSION_COOKIE = 'nd_admin_session';

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.supabase.co https://api.openai.com https://generativelanguage.googleapis.com",
  "media-src 'self' blob: https:",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

function applySecurityHeaders(response: NextResponse, pathname: string): NextResponse {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
  response.headers.set('X-DNS-Prefetch-Control', 'off');
  response.headers.set('Content-Security-Policy', CONTENT_SECURITY_POLICY);

  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_COOKIES !== 'true') {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  // Never allow browser/proxy caching of Superadmin, Admin API, or Auth responses
  if (pathname.startsWith('/superadmin') || pathname.startsWith('/api/admin') || pathname.startsWith('/api/auth')) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  }

  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Enforce CSRF origin validation on all state-changing API requests
  if (pathname.startsWith('/api/') && !verifyCsrfOrigin(request)) {
    return applySecurityHeaders(
      NextResponse.json(
        { error: 'Forbidden: cross-origin state-changing request rejected' },
        { status: 403 }
      ),
      pathname
    );
  }

  // Lightweight edge gate for /superadmin protected pages (real DB RBAC validation runs server-side in layout & APIs)
  if (pathname.startsWith('/superadmin') && pathname !== '/superadmin/login') {
    const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    if (!token) {
      const loginUrl = new URL('/superadmin/login', request.url);
      loginUrl.searchParams.set('next', pathname);
      return applySecurityHeaders(NextResponse.redirect(loginUrl), pathname);
    }
  }

  return applySecurityHeaders(NextResponse.next(), pathname);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icons/).*)'],
};
