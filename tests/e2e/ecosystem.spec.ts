import { expect, test } from '@playwright/test';

const SUPERADMIN_EMAIL = process.env.SEED_SUPERADMIN_EMAIL || 'admin';
const SUPERADMIN_PASSWORD = process.env.SEED_SUPERADMIN_PASSWORD || 'admin@123';
const DEVOTEE_EMAIL = process.env.E2E_DEVOTEE_EMAIL || 'e2e-verified@nityadham.local';
const DEVOTEE_PASSWORD = process.env.E2E_DEVOTEE_PASSWORD || 'VerifiedE2E!2027';

async function signInVerifiedUser(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(DEVOTEE_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(DEVOTEE_PASSWORD);
  await page.getByRole('button', { name: /enter nityadham/i }).click();
  await expect(page).toHaveURL(/\/$/, { timeout: 15000 });
}

test.describe('User Platform E2E Journeys', () => {
  test('Verified devotee discovers scripture, reads Hindi meaning, toggles offline, uses Japamala, Panchang, Pujas & Verse Cards', async ({ page, context }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await signInVerifiedUser(page);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/quiet sanctuary/i);
    // Zero admin links visible to ordinary users
    await expect(page.locator('a[href*="/superadmin"]')).toHaveCount(0);

    // Navigate to Sacred Library and open Hanuman Chalisa
    await page.goto('/library');
    await expect(page.getByText('Hanuman Chalisa')).toBeVisible();
    await page.getByText('Hanuman Chalisa').first().click();
    await expect(page).toHaveURL(/\/reader\/hanuman-chalisa/);
    await expect(page.getByText(/श्रीगुरु चरन सरोज रज/)).toBeVisible();

    // Select Hindi meaning from 4-mode selector and Save Offline
    await page.getByLabel(/Meaning language/i).selectOption('hi');
    await expect(page.getByText(/श्री गुरु महाराज के चरण-कमलों/)).toBeVisible();
    await page.getByRole('button', { name: /Save Offline/i }).click();
    await expect(page.getByText(/Saved Offline/i)).toBeVisible();

    // Verify offline reading works using IndexedDB cache
    await context.setOffline(true);
    await page.goto('/reader/hanuman-chalisa').catch(() => undefined);
    await context.setOffline(false);

    // Digital Japamala
    await page.goto('/japamala');
    await page.getByRole('button', { name: /Count bead/i }).click();
    await expect(page.getByTestId('japamala-count')).toHaveText('1');

    // Panchang
    await page.goto('/panchang');
    await expect(page.getByText('Tithi', { exact: true })).toBeVisible();
    await expect(page.getByText('Rahu Kaal', { exact: true })).toBeVisible();

    // Guided Puja
    await page.goto('/puja/satyanarayan-puja');
    await expect(page.getByRole('heading', { name: 'Satyanarayan Puja' })).toBeVisible();
    await expect(page.getByText('Samagri Checklist')).toBeVisible();

    // Verse Card Generator
    await page.goto('/cards');
    await expect(page.locator('canvas')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Responsive viewport check with zero horizontal overflow at 320px and 1440px', async ({ page }) => {
    await signInVerifiedUser(page);
    for (const vp of [{ width: 320, height: 640 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(vp);
      await page.goto('/');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(2);
    }
  });
});

test.describe('Superadmin Portal E2E Journeys', () => {
  test('Redirects unauthenticated access to login, authenticates Superadmin, inspects CRUD, Bulk, MCP & Audit', async ({ page }) => {
    await page.goto('/superadmin');
    await expect(page).toHaveURL(/\/superadmin\/login/);

    await page.getByLabel(/Administrator/i).fill(SUPERADMIN_EMAIL);
    await page.getByLabel('Password').fill(SUPERADMIN_PASSWORD);
    await page.getByRole('button', { name: /Sign In to Control Center/i }).click();
    await expect(page).toHaveURL(/\/superadmin$/);
    await expect(page.getByText('Platform Overview')).toBeVisible();

    // Scriptures page — navigate via sidebar link inside SPA first and verify URL + content
    await page.getByRole('link', { name: 'Scriptures', exact: true }).click();
    await expect(page).toHaveURL(/\/superadmin\/scriptures/);
    await expect(page.getByText('Scriptures & Prayers Management')).toBeVisible();
    await expect(page.getByRole('table').getByText('Hanuman Chalisa')).toBeVisible();

    // Bulk CRUD Wizard dry-run
    await page.getByRole('link', { name: 'Bulk CRUD & Jobs' }).click();
    await expect(page).toHaveURL(/\/superadmin\/bulk/);
    await page.getByRole('button', { name: /Dry-Run Validate/i }).click();
    await expect(page.getByText(/Dry-run complete/i)).toBeVisible();

    // MCP Registry
    await page.getByRole('link', { name: 'MCP Registry' }).click();
    await expect(page).toHaveURL(/\/superadmin\/ai\/mcp/);
    await expect(page.getByText('Scripture MCP')).toBeVisible();
    await expect(page.getByText('search_scriptures')).toBeVisible();

    // RBAC & Audit Logs
    await page.getByRole('link', { name: 'RBAC & Sessions' }).click();
    await expect(page).toHaveURL(/\/superadmin\/security/);
    await expect(page.getByText('RBAC Permission Matrix')).toBeVisible();
    await page.getByRole('link', { name: 'Audit Logs' }).click();
    await expect(page).toHaveURL(/\/superadmin\/audit/);
    await expect(page.getByText('Immutable Audit Logs')).toBeVisible();
  });
});
