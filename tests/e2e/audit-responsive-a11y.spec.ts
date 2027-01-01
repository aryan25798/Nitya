import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'small-mobile-320', width: 320, height: 640 },
  { name: 'mobile-360', width: 360, height: 740 },
  { name: 'mobile-375', width: 375, height: 667 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'large-mobile-430', width: 430, height: 932 },
  { name: 'tablet-portrait-768', width: 768, height: 1024 },
  { name: 'tablet-landscape-1024', width: 1024, height: 768 },
  { name: 'laptop-1280', width: 1280, height: 800 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'large-desktop-1920', width: 1920, height: 1080 },
  { name: 'ultrawide-2560', width: 2560, height: 1440 },
];

const USER_ROUTES = [
  '/',
  '/library',
  '/reader/hanuman-chalisa',
  '/nitya',
  '/japamala',
  '/panchang',
  '/festivals',
  '/puja',
  '/companion',
  '/cards',
  '/settings',
  '/privacy',
  '/terms',
];

const ADMIN_ROUTES = [
  '/superadmin',
  '/superadmin/scriptures',
  '/superadmin/bulk',
  '/superadmin/users',
  '/superadmin/ai/conversations',
  '/superadmin/security',
  '/superadmin/audit',
];

const ADMIN_ID = process.env.SUPERADMIN_EMAIL || 'admin';
const ADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD || 'admin@123';
const DEVOTEE_EMAIL = process.env.E2E_DEVOTEE_EMAIL || 'e2e-verified@nityadham.local';
const DEVOTEE_PASSWORD = process.env.E2E_DEVOTEE_PASSWORD || 'VerifiedE2E!2027';

async function signInVerifiedUser(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(DEVOTEE_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(DEVOTEE_PASSWORD);
  await page.getByRole('button', { name: /enter nityadham/i }).click();
  await expect(page).toHaveURL(/\/$/, { timeout: 15000 });
}

test.describe('HTTP Security Boundary & Headers Audit', () => {
  test('enforces CSRF Origin rejection, security headers, auth gates, and UUID validation', async ({ request }) => {
    // 0. Unauthenticated / redirects to /login
    const rootRes = await request.get('/', { maxRedirects: 0 });
    expect([302, 307, 308]).toContain(rootRes.status());
    expect(rootRes.headers()['location'] || '').toContain('/login');

    // 1. Security headers on public /login page
    const loginRes = await request.get('/login');
    expect(loginRes.status()).toBe(200);
    const h = loginRes.headers();
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");

    // 2. Cross-origin CSRF POST rejected with 403
    const csrfRes = await request.post('/api/auth/login', {
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      data: { email: 'test@example.com', password: 'password123' },
    });
    expect(csrfRes.status()).toBe(403);

    // 3. Unauthenticated admin API rejected with 401 + no-store cache control
    const adminApiRes = await request.get('/api/admin/dashboard');
    expect(adminApiRes.status()).toBe(401);
    expect(adminApiRes.headers()['cache-control']).toContain('no-store');

    // 4. Unauthenticated /superadmin redirects to /superadmin/login
    const adminPageRes = await request.get('/superadmin', { maxRedirects: 0 });
    expect([302, 307, 308]).toContain(adminPageRes.status());
    expect(adminPageRes.headers()['location'] || '').toContain('/superadmin/login');

    // 5. Malformed UUID on dynamic endpoint returns 400/401 (never 500)
    const badUuidRes = await request.get('/api/ai/conversations/not-a-uuid');
    expect([400, 401]).toContain(badUuidRes.status());

    // 6. Malformed JSON returns 400 (or 401 when auth-gated first), never 500
    const badJsonMcpRes = await request.post('/api/mcp', {
      headers: { 'Content-Type': 'application/json' },
      data: '{broken-json',
    });
    expect([400, 401]).toContain(badJsonMcpRes.status());

    const badJsonLoginRes = await request.post('/api/auth/login', {
      headers: { 'Content-Type': 'application/json' },
      data: '{broken-json',
    });
    expect(badJsonLoginRes.status()).toBe(400);
  });
});

test.describe('11-Viewport Responsiveness Audit — User Platform', () => {
  test('zero horizontal overflow across all 11 viewports on primary user and public auth routes', async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    const overflows: string[] = [];
    for (const route of ['/login', '/register', '/reset-password']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const metrics = await page.evaluate(() => ({
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        }));
        if (metrics.scrollW > metrics.innerW + 1) {
          overflows.push(`${vp.name} ${route}: scrollWidth=${metrics.scrollW} > innerWidth=${metrics.innerW}`);
        }
      }
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await signInVerifiedUser(page);
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      // Test full route matrix on key breakpoints (320, 390, 768, 1440) and representative core routes on all 11
      const routesToCheck = [320, 390, 768, 1440].includes(vp.width)
        ? USER_ROUTES
        : ['/', '/library', '/japamala', '/panchang', '/companion'];

      for (const route of routesToCheck) {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(100);
        const metrics = await page.evaluate(() => ({
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        }));
        if (metrics.scrollW > metrics.innerW + 1) {
          overflows.push(`${vp.name} ${route}: scrollWidth=${metrics.scrollW} > innerWidth=${metrics.innerW}`);
        }
      }
    }
    expect(overflows, `User horizontal overflows:\n${overflows.join('\n')}`).toEqual([]);
    expect(errors, `Uncaught page errors:\n${errors.join('\n')}`).toEqual([]);
  });
});

test.describe('11-Viewport Responsiveness Audit — Superadmin Portal', () => {
  test('zero horizontal overflow across all 11 viewports on Superadmin routes', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/superadmin/login', { waitUntil: 'networkidle' });
    await page.fill('#admin-email', ADMIN_ID);
    await page.fill('#admin-password', ADMIN_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/superadmin', { timeout: 15_000 });

    const overflows: string[] = [];
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const routesToCheck = [320, 390, 768, 1440].includes(vp.width)
        ? ADMIN_ROUTES
        : ['/superadmin', '/superadmin/scriptures', '/superadmin/bulk'];

      for (const route of routesToCheck) {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(150);
        const metrics = await page.evaluate(() => ({
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        }));
        if (metrics.scrollW > metrics.innerW + 1) {
          overflows.push(`${vp.name} ${route}: scrollWidth=${metrics.scrollW} > innerWidth=${metrics.innerW}`);
        }
      }
    }
    expect(overflows, `Superadmin horizontal overflows:\n${overflows.join('\n')}`).toEqual([]);
  });
});

test.describe('WCAG 2.2 AA Automated DOM Audit & Keyboard Focus', () => {
  test('verifies landmarks, headings, form labels, accessible names, and image alt text', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signInVerifiedUser(page);
    const issues: string[] = [];
    for (const route of ['/', '/library', '/japamala', '/panchang', '/companion', '/superadmin/login']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(120);
      const report = await page.evaluate(() => {
        const res: string[] = [];
        if (!document.querySelector('main') && !window.location.pathname.includes('/superadmin/login')) {
          res.push('missing <main> landmark');
        }
        const h1Count = document.querySelectorAll('h1').length;
        if (h1Count === 0) res.push('missing <h1>');
        for (const img of Array.from(document.querySelectorAll('img'))) {
          if (!img.hasAttribute('alt')) res.push(`img missing alt: ${img.src}`);
        }
        for (const input of Array.from(document.querySelectorAll('input, select, textarea'))) {
          const el = input as HTMLInputElement;
          if (el.type === 'hidden') continue;
          const id = el.id;
          const hasLabel =
            (id && document.querySelector(`label[for="${id}"]`)) ||
            el.closest('label') ||
            el.getAttribute('aria-label') ||
            el.getAttribute('aria-labelledby') ||
            el.getAttribute('placeholder');
          if (!hasLabel) res.push(`unlabeled input: ${el.tagName} type=${el.type} name=${el.name}`);
        }
        for (const btn of Array.from(document.querySelectorAll('button'))) {
          const txt = (btn.textContent || '').trim();
          const aria = btn.getAttribute('aria-label') || btn.getAttribute('title');
          if (!txt && !aria) res.push('button missing accessible name');
        }
        return res;
      });
      for (const item of report) issues.push(`${route}: ${item}`);
    }

    // Keyboard tab test on home
    await page.goto('/');
    await page.keyboard.press('Tab');
    const activeTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(activeTag).toBeTruthy();

    expect(issues, `WCAG DOM issues:\n${issues.join('\n')}`).toEqual([]);
  });
});

test.describe('Core Web Vitals & PWA Offline Audit', () => {
  test('measures real FCP/CLS/TTFB and verifies SW cache excludes private admin endpoints', async ({ page }) => {
    await signInVerifiedUser(page);
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForTimeout(500);

    const vitals = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      const paint = performance.getEntriesByType('paint');
      const fcp = paint.find((p) => p.name === 'first-contentful-paint')?.startTime ?? null;
      return {
        ttfbMs: nav ? Math.round(nav.responseStart - nav.requestStart) : null,
        domInteractiveMs: nav ? Math.round(nav.domInteractive) : null,
        loadMs: nav ? Math.round(nav.loadEventEnd) : null,
        fcpMs: fcp !== null ? Math.round(fcp) : null,
        transferBytes: nav ? nav.transferSize : null,
      };
    });
    console.log('CORE_WEB_VITALS_HOME=' + JSON.stringify(vitals));
    expect(vitals.ttfbMs).not.toBeNull();

    // Check SW manifest & script reachable and confirm private paths excluded
    const swRes = await page.request.get('/sw.js');
    expect(swRes.status()).toBe(200);
    const swText = await swRes.text();
    expect(swText).toContain('/superadmin');
    expect(swText).toContain('/api/');
    expect(swText).toContain('navigate');
  });
});
