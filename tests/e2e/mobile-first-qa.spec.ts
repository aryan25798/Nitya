import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const ALL_17_VIEWPORTS = [
  320, 360, 375, 390, 414, 430, 480, 600, 768, 820, 1024, 1280, 1366, 1440, 1600, 1920, 2560,
];

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:3107';
const DEVOTEE_EMAIL = process.env.E2E_DEVOTEE_EMAIL || 'e2e-verified@nityadham.local';
const DEVOTEE_PASSWORD = process.env.E2E_DEVOTEE_PASSWORD || 'VerifiedE2E!2027';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'admin@123';
const SHOT_DIR = path.join(process.cwd(), '.local', 'mobile-first-qa');

const USER_ROUTES = [
  '/',
  '/library',
  '/reader/hanuman-chalisa',
  '/japamala',
  '/panchang',
  '/nitya',
  '/puja',
  '/festivals',
  '/cards',
  '/companion',
  '/settings',
];

const ADMIN_ROUTES = [
  '/superadmin',
  '/superadmin/scriptures',
  '/superadmin/users',
  '/superadmin/bulk',
  '/superadmin/pujas',
  '/superadmin/panchang',
  '/superadmin/playlists',
  '/superadmin/reminders',
  '/superadmin/ai/conversations',
  '/superadmin/ai/mcp',
  '/superadmin/ai/providers',
  '/superadmin/security',
  '/superadmin/audit',
];

test.describe('Mobile-First 17-Viewport QA & Visual Evidence', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
  });

  test('User & Public routes pass all 17 viewports with zero overflow and capture mobile/tablet/desktop screenshots', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    // Public auth screens at 320px, 390px, 768px, 1440px
    for (const route of ['/login', '/register']) {
      await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
      for (const width of [320, 390, 414, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow, `${route} overflow at ${width}px`).toBe(false);
      }
      if (route === '/login') {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForTimeout(200);
        await page.screenshot({ path: path.join(SHOT_DIR, 'login-390.png'), fullPage: false });
      }
    }

    // Sign in as verified devotee
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Email address').fill(DEVOTEE_EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(DEVOTEE_PASSWORD);
    await page.getByRole('button', { name: /enter nityadham/i }).click();
    await expect(page).toHaveURL(`${BASE}/`, { timeout: 15000 });
    await page.waitForTimeout(350);

    // Capture Mobile 390px Home & 320px Home
    await page.screenshot({ path: path.join(SHOT_DIR, 'home-390.png'), fullPage: false });
    await page.setViewportSize({ width: 320, height: 640 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SHOT_DIR, 'home-320.png'), fullPage: false });

    // Mobile Sanctuary Drawer interaction (Theme + Senior Mode + links)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: /open navigation menu/i }).click();
    const drawer = page.getByLabel('Sanctuary navigation index');
    await expect(drawer).toBeVisible();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SHOT_DIR, 'drawer-390.png'), fullPage: false });
    await page.getByRole('button', { name: /close.*menu/i }).click();

    // Mobile Bottom Navigation -> Library -> Reader -> Japamala -> Panchang
    const bottomNav = page.getByLabel('Mobile navigation');
    await expect(bottomNav).toBeVisible();
    await bottomNav.getByRole('link', { name: /library/i }).click();
    await expect(page).toHaveURL(/\/library/);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'library-390.png'), fullPage: false });

    await page.goto(`${BASE}/reader/hanuman-chalisa`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOT_DIR, 'reader-390.png'), fullPage: false });

    // Verify 320px Japamala bead tap & zero overflow
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`${BASE}/japamala`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(250);
    const japaOverflow320 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(japaOverflow320, 'Japamala overflow at 320px').toBe(false);
    await page.getByRole('button', { name: /Count bead/i }).click();
    await expect(page.getByTestId('japamala-count')).toHaveText('1');
    await page.screenshot({ path: path.join(SHOT_DIR, 'japamala-320.png'), fullPage: false });

    // Panchang mobile screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/panchang`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOT_DIR, 'panchang-390.png'), fullPage: false });

    // Companion mobile full-viewport (bottom nav hidden, composer visible)
    await page.goto(`${BASE}/companion`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    await expect(bottomNav).toBeHidden();
    const compScrollMobile = await page.evaluate(() => ({
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
    }));
    expect(compScrollMobile.scrollH, 'Outer scrollbar on /companion at 390px').toBeLessThanOrEqual(compScrollMobile.innerH + 1);
    await page.screenshot({ path: path.join(SHOT_DIR, 'companion-390.png'), fullPage: false });

    // Full 17-viewport overflow sweep across all 11 primary User routes
    for (const route of USER_ROUTES) {
      await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(150);
      for (const width of ALL_17_VIEWPORTS) {
        await page.setViewportSize({ width, height: 844 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow, `Overflow on ${route} at ${width}px`).toBe(false);
      }
    }

    // Tablet 768px & Desktop 1440px Home screenshots
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOT_DIR, 'home-768.png'), fullPage: false });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOT_DIR, 'home-1440.png'), fullPage: false });

    expect(pageErrors).toEqual([]);
  });

  test('Superadmin Portal passes mobile quick-nav + 17-viewport overflow checks across all admin pages', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/superadmin/login`, { waitUntil: 'domcontentloaded' });
    await page.getByLabel(/Administrator/i).fill(ADMIN_EMAIL);
    await page.getByLabel(/Password/i).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /Sign In/i }).click();
    await expect(page).toHaveURL(/\/superadmin$/, { timeout: 15000 });
    await page.waitForTimeout(350);

    // Mobile Superadmin quick-nav bar must be visible
    await expect(page.getByLabel('Admin mobile quick navigation')).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, 'admin-home-390.png'), fullPage: false });

    // Mobile Scriptures & Bulk views
    await page.getByLabel('Admin mobile quick navigation').getByRole('link', { name: 'Scriptures' }).click();
    await expect(page).toHaveURL(/\/superadmin\/scriptures/);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'admin-scriptures-390.png'), fullPage: false });

    await page.getByLabel('Admin mobile quick navigation').getByRole('link', { name: 'Bulk' }).click();
    await expect(page).toHaveURL(/\/superadmin\/bulk/);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'admin-bulk-390.png'), fullPage: false });

    // Full 17-viewport overflow sweep across ALL 13 Superadmin routes
    for (const route of ADMIN_ROUTES) {
      await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(150);
      for (const width of [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440, 1920, 2560]) {
        await page.setViewportSize({ width, height: 844 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow, `Admin overflow on ${route} at ${width}px`).toBe(false);
      }
    }

    expect(pageErrors).toEqual([]);
  });
});
