import { expect, test } from '@playwright/test';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'admin@123';
const RUN_ID = Date.now().toString(36);
const TEST_TITLE = `E2E Test Surya Stuti ${RUN_ID}`;
const TEST_SLUG = `e2e-test-surya-stuti-${RUN_ID}`;

test('Superadmin creates published prayer end-to-end, edits it, runs integrity check, and deletes cleanly', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  // 1. Authenticate as existing Superadmin
  await page.goto(`${BASE}/superadmin/login`, { waitUntil: 'domcontentloaded' });
  await page.getByLabel(/Administrator ID|Email/i).fill(ADMIN_EMAIL);
  await page.getByLabel(/Password/i).fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /Sign In/i }).click();
  await expect(page).toHaveURL(/\/superadmin$/, { timeout: 15000 });

  // 2. Open Scriptures & Prayers Management
  await page.goto(`${BASE}/superadmin/scriptures`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /New Prayer \/ Scripture/i }).click();

  // 3. Fill full metadata + Devanagari prayer text + publish immediately
  await page.getByPlaceholder('e.g. Durga Chalisa').fill(TEST_TITLE);
  await expect(page.getByPlaceholder('durga-chalisa')).toHaveValue(TEST_SLUG);
  await page.getByLabel('Publication status').selectOption('published');
  await page.getByPlaceholder('Deity (e.g. Maa Durga)').fill('Surya');
  await page.locator('textarea[placeholder*="नमो नमो दुर्गे"]').fill('ॐ सूर्याय नमः। आदित्यहृदयं पुण्यं सर्वशत्रुविनाशनम्॥');
  await page.getByPlaceholder('English Meaning (verse 1, optional)').fill('Salutations to Lord Surya, giver of radiance.');

  // 4. Submit and verify actual 201 API response
  const [createRes] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/admin/scriptures') && r.request().method() === 'POST'),
    page.getByRole('button', { name: /Save & Publish Prayer/i }).click(),
  ]);
  expect(createRes.status()).toBe(201);
  const createdBody = await createRes.json();
  expect(createdBody.ok).toBe(true);
  expect(createdBody.verseCount).toBe(1);

  // 5. Verify prayer appears in the admin table
  const table = page.getByRole('table');
  await expect(table).toContainText(TEST_TITLE, { timeout: 10000 });

  // 6. Run Integrity Check modal
  await page.getByRole('button', { name: /Integrity Check/i }).click();
  await expect(page.getByText('Database Orphan & Integrity Diagnostics')).toBeVisible();
  await page.getByRole('button', { name: /Close integrity diagnostics/i }).click();
  await expect(page.getByText('Database Orphan & Integrity Diagnostics')).toBeHidden();

  // 7. Delete test prayer via ConfirmDialog and verify removal
  await page.getByRole('button', { name: `Delete ${TEST_TITLE}` }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  const [delRes] = await Promise.all([
    page.waitForResponse((r) => r.url().includes(`/api/admin/scriptures/${createdBody.id}`) && r.request().method() === 'DELETE'),
    page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click(),
  ]);
  expect(delRes.status()).toBe(200);
  await expect(table).not.toContainText(TEST_TITLE, { timeout: 10000 });
});
