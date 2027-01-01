import { expect, test } from '@playwright/test';

const VIEWPORTS = [320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560];
const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'admin@123';
const DEVOTEE_EMAIL = process.env.E2E_DEVOTEE_EMAIL || 'e2e-verified@nityadham.local';
const DEVOTEE_PASSWORD = process.env.E2E_DEVOTEE_PASSWORD || 'VerifiedE2E!2027';

test.describe('Strict Authentication Gate & Public Auth Pages', () => {
  test('redirects unauthenticated visitors from / to /login and blocks APIs with 401', async ({ page, request }) => {
    await page.goto(`${BASE}/`);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();

    for (const apiPath of ['/api/scriptures', '/api/panchang']) {
      const res = await request.get(`${BASE}${apiPath}`);
      expect(res.status(), `${apiPath} should return 401`).toBe(401);
    }

    const mcpRes = await request.post(`${BASE}/api/mcp`, {
      data: { toolName: 'search_scriptures', arguments: { query: 'Hanuman' } },
    });
    expect(mcpRes.status(), '/api/mcp POST should return 401').toBe(401);

    const chatRes = await request.post(`${BASE}/api/ai/chat`, {
      data: { message: 'Hello' },
    });
    expect(chatRes.status()).toBe(401);
  });

  test('renders /login and /register cleanly across all 11 viewports without overflow', async ({ page }) => {
    for (const route of ['/login', '/register', '/privacy']) {
      await page.goto(`${BASE}${route}`);
      for (const width of VIEWPORTS) {
        await page.setViewportSize({ width, height: 844 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow, `Overflow on ${route} at ${width}px`).toBe(false);
      }
    }
  });
});

test.describe('Authenticated Sanctuary, Global AI Companion & 11-Viewport Responsiveness', () => {
  test('signs in as verified devotee, uses Global Companion on Reader with clean non-JSON output, and checks 11 viewports', async ({
    page,
  }) => {
    await page.goto(`${BASE}/login`);
    await page.getByLabel('Email address').fill(DEVOTEE_EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(DEVOTEE_PASSWORD);
    await page.getByRole('button', { name: /enter nityadham/i }).click();
    await expect(page).toHaveURL(`${BASE}/`, { timeout: 15000 });

    // Navigate to Hanuman Chalisa reader
    await page.goto(`${BASE}/reader/hanuman-chalisa`);
    await expect(page.getByRole('heading', { name: /hanuman chalisa/i })).toBeVisible({ timeout: 15000 });

    // Open single Global AI Companion drawer
    await page.getByRole('button', { name: /open ai spiritual companion/i }).click();
    const dialog = page.getByRole('dialog', { name: /ai spiritual companion/i });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/Context: Hanuman Chalisa/i);

    // Send a natural question and confirm NO raw MCP JSON / tool names / SUCCESS tokens leak
    await dialog.getByLabel('Message AI Spiritual Companion').fill('Show me Hanuman Chalisa in Hindi with meaning');
    await dialog.getByRole('button', { name: /send message/i }).click();
    await expect(dialog).toContainText(/Hanuman Chalisa/i, { timeout: 15000 });
    await page.waitForTimeout(800);
    const dialogText = await dialog.innerText();
    expect(dialogText).not.toContain('MCP Tool');
    expect(dialogText).not.toContain('search_scriptures');
    expect(dialogText).not.toContain('get_scripture');
    expect(dialogText).not.toContain('"toolName"');

    // Close and verify responsiveness across all 11 viewports on key pages
    await dialog.getByRole('button', { name: /close companion/i }).click();
    for (const route of ['/', '/library', '/reader/hanuman-chalisa', '/japamala', '/panchang', '/settings']) {
      await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(150);
      for (const width of VIEWPORTS) {
        await page.setViewportSize({ width, height: 844 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow, `Overflow on ${route} at ${width}px`).toBe(false);
      }
    }
  });
});

test.describe('Preserved Superadmin Login', () => {
  test('existing Superadmin credentials still authenticate cleanly', async ({ page }) => {
    await page.goto(`${BASE}/superadmin/login`);
    await page.locator('input[type="text"], input[type="email"]').first().fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').first().fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /sign in|login/i }).click();
    await expect(page).toHaveURL(/\/superadmin($|\/(?!login))/, { timeout: 15000 });

    for (const width of [320, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `Overflow on /superadmin at ${width}px`).toBe(false);
    }
  });
});
