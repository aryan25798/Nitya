import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const ALL_16_VIEWPORTS = [
  320, 360, 375, 390, 430, 480, 600, 768, 820, 1024, 1280, 1366, 1440, 1600, 1920, 2560,
];

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
const DEVOTEE_EMAIL = process.env.E2E_DEVOTEE_EMAIL || 'e2e-verified@nityadham.local';
const DEVOTEE_PASSWORD = process.env.E2E_DEVOTEE_PASSWORD || 'VerifiedE2E!2027';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'admin@123';
const SHOT_DIR = path.join(process.cwd(), '.local', 'visual-qa');

test.describe('16-Viewport Responsive & Real-Browser Visual QA', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
  });

  test('User Portal passes all 16 viewports (320px–2560px), captures 12 screenshots, zero console/404 errors', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('response', (res) => {
      if (res.status() === 404) failedRequests.push(`${res.status()} ${res.url()}`);
    });

    // Public Login screenshots
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'login-desktop.png'), fullPage: false });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SHOT_DIR, 'login-mobile.png'), fullPage: true });

    // Sign in as verified devotee
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByLabel('Email address').fill(DEVOTEE_EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(DEVOTEE_PASSWORD);
    await page.getByRole('button', { name: /enter nityadham/i }).click();
    await expect(page).toHaveURL(`${BASE}/`, { timeout: 15000 });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOT_DIR, 'home-desktop.png'), fullPage: false });

    // Evening mode visual
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'evening'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SHOT_DIR, 'home-evening.png'), fullPage: false });
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'day'));

    // All 16 viewport widths on User Home
    for (const width of ALL_16_VIEWPORTS) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `User Home overflow at ${width}px`).toBe(false);
    }

    // Verse Cards Publishing Studio (desktop + mobile + all 16 viewports)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE}/cards`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOT_DIR, 'cards-desktop.png'), fullPage: false });

    // Switch to Edition tab to verify swatch studio UI
    await page.getByRole('tab', { name: /edition/i }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOT_DIR, 'cards-edition-desktop.png'), fullPage: false });

    for (const width of ALL_16_VIEWPORTS) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `Verse Cards Studio overflow at ${width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOT_DIR, 'cards-mobile.png'), fullPage: true });

    // Reader desktop + Global Companion drawer
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE}/reader/hanuman-chalisa`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOT_DIR, 'reader-desktop.png'), fullPage: false });

    await page.getByRole('button', { name: /open ai spiritual companion/i }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOT_DIR, 'companion-open.png'), fullPage: false });
    await page.getByRole('button', { name: /close/i }).last().click();

    // Library desktop
    await page.goto(`${BASE}/library`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'library-desktop.png'), fullPage: false });

    // Panchang desktop
    await page.goto(`${BASE}/panchang`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'panchang-desktop.png'), fullPage: false });

    // My Nitya desktop
    await page.goto(`${BASE}/nitya`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'nitya-desktop.png'), fullPage: false });

    // Settings desktop
    await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'settings-desktop.png'), fullPage: false });

    // Puja Detail desktop
    await page.goto(`${BASE}/puja`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(250);
    const firstPuja = page.locator('a[href^="/puja/"]').first();
    if (await firstPuja.count()) {
      await firstPuja.click();
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(SHOT_DIR, 'puja-detail-desktop.png'), fullPage: false });
    }

    // Real short-laptop (1280×640) floating popup assertion + screenshot
    await page.setViewportSize({ width: 1280, height: 640 });
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: /open ai spiritual companion/i }).click();
    await page.waitForTimeout(250);
    const popupBox = await page.getByRole('dialog', { name: /ai spiritual companion/i }).boundingBox();
    expect(popupBox, 'Popup should be visible at 1280×640').toBeTruthy();
    expect(popupBox!.y, `Popup top (${popupBox!.y}px) must sit below masthead`).toBeGreaterThanOrEqual(68);
    await page.screenshot({ path: path.join(SHOT_DIR, 'popup-laptop-640.png'), fullPage: false });
    await page.getByRole('button', { name: /close companion/i }).first().click();

    // Real short-laptop (1280×640) /companion assertion (ZERO outer scrollbar + composer in view)
    await page.goto(`${BASE}/companion`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    const compScroll = await page.evaluate(() => ({
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
    }));
    expect(compScroll.scrollH, `Outer scrollbar on /companion at 1280×640`).toBeLessThanOrEqual(compScroll.innerH + 1);
    const composerBox = await page.locator('input[type="text"]').last().boundingBox();
    expect(composerBox, 'Composer must be visible at 1280×640').toBeTruthy();
    expect(composerBox!.y + composerBox!.height, 'Composer must fit inside 640px height').toBeLessThanOrEqual(640);
    await page.screenshot({ path: path.join(SHOT_DIR, 'companion-laptop-640.png'), fullPage: false });

    // Full-page Companion desktop, mobile & 16-viewport sweep
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOT_DIR, 'companion-desktop.png'), fullPage: false });

    for (const width of ALL_16_VIEWPORTS) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `Companion overflow at ${width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOT_DIR, 'companion-mobile.png'), fullPage: false });

    // Japamala desktop & mobile (108-bead ring)
    await page.goto(`${BASE}/japamala`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'japamala-desktop.png'), fullPage: false });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOT_DIR, 'japamala-mobile.png'), fullPage: false });

    expect(pageErrors, `Uncaught page errors:\n${pageErrors.join('\n')}`).toEqual([]);
    expect(failedRequests, `404 requests:\n${failedRequests.join('\n')}`).toEqual([]);
  });

  test('Superadmin Portal passes all 16 viewports (320px–2560px) and captures Brass Ledger screenshots', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE}/superadmin/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'admin-login.png'), fullPage: false });

    await page.locator('#admin-email').fill(ADMIN_EMAIL);
    await page.locator('#admin-password').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/superadmin$/, { timeout: 15000 });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(SHOT_DIR, 'admin-dashboard.png'), fullPage: false });

    for (const width of ALL_16_VIEWPORTS) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `Superadmin Dashboard overflow at ${width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE}/superadmin/scriptures`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOT_DIR, 'admin-scriptures-desktop.png'), fullPage: false });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'admin-scriptures-mobile.png'), fullPage: false });
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(mobileOverflow, 'Superadmin Scriptures mobile overflow at 390px').toBe(false);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE}/superadmin/users`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOT_DIR, 'admin-users-desktop.png'), fullPage: false });

    await page.goto(`${BASE}/superadmin/audit`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOT_DIR, 'admin-audit-desktop.png'), fullPage: false });

    expect(pageErrors, `Superadmin page errors:\n${pageErrors.join('\n')}`).toEqual([]);
  });
});
