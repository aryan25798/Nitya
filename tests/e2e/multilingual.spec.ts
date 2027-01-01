import { expect, test } from '@playwright/test';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
const DEVOTEE_EMAIL = process.env.E2E_DEVOTEE_EMAIL || 'e2e-verified@nityadham.local';
const DEVOTEE_PASSWORD = process.env.E2E_DEVOTEE_PASSWORD || 'VerifiedE2E!2027';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'admin@123';

test.describe('Platform-Wide Multilingual Experience (hi, hinglish, en, sa)', () => {
  test('switches all 4 languages on /login and verifies clean Devanagari & Roman rendering without overflow', async ({
    page,
  }) => {
    await page.goto(`${BASE}/login`);
    const selector = page.getByTestId('language-selector');
    await expect(selector).toBeVisible();

    // Hindi
    await selector.selectOption('hi');
    await expect(page.locator('html')).toHaveAttribute('data-lang', 'hi');
    await expect(page.getByRole('heading', { name: 'लॉग इन करें' })).toBeVisible();

    // Hinglish
    await selector.selectOption('hinglish');
    await expect(page.locator('html')).toHaveAttribute('data-lang', 'hinglish');
    await expect(page.getByRole('heading', { name: /sign in karein/i })).toBeVisible();

    // Sanskrit
    await selector.selectOption('sa');
    await expect(page.locator('html')).toHaveAttribute('data-lang', 'sa');
    await expect(page.getByRole('heading', { name: 'प्रविशतु' })).toBeVisible();

    // Verify zero horizontal overflow at 320, 390, 768, 1440 in Sanskrit (longest Devanagari strings)
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `Overflow on /login in Sanskrit at ${width}px`).toBe(false);
    }

    // Reset back to English
    await selector.selectOption('en');
    await expect(page.locator('html')).toHaveAttribute('data-lang', 'en');
  });

  test('authenticated user switches language, searches in Hindi/Sanskrit, sees honest missing translation banner, and uses Companion', async ({
    page,
  }) => {
    await page.goto(`${BASE}/login`);
    await page.getByTestId('language-selector').selectOption('en');
    await page.getByLabel('Email address').fill(DEVOTEE_EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(DEVOTEE_PASSWORD);
    await page.getByRole('button', { name: /enter nityadham/i }).click();
    await expect(page).toHaveURL(`${BASE}/`, { timeout: 15000 });

    // Switch authenticated account preference to Hindi and confirm persistence across reload
    const selector = page.getByTestId('language-selector').first();
    await selector.selectOption('hi');
    await page.waitForTimeout(600);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-lang', 'hi');

    // Multilingual search in Library using Devanagari query
    await page.goto(`${BASE}/library`);
    const searchInput = page.locator('input[type="search"]').first();
    await searchInput.fill('हनुमान चालीसा खोजें');
    await expect(page.getByText('Hanuman Chalisa').first()).toBeVisible({ timeout: 10000 });

    // Check Reader honest missing-translation banner when Sanskrit meaning is selected
    await page.goto(`${BASE}/reader/hanuman-chalisa`);
    const meaningSelect = page.locator('select').first();
    await meaningSelect.selectOption('sa');
    await expect(page.getByText(/अस्यां भाषायां सत्यापितः अनुवादः|Verified translation not yet available|इस भाषा में सत्यापित अनुवाद अभी उपलब्ध नहीं है/i).first()).toBeVisible({ timeout: 10000 });

    // Open Global Companion in Hindi mode and verify clean non-JSON reply
    await page.getByRole('button', { name: /open ai spiritual companion/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.locator('input[type="text"]').fill('आज का पंचांग क्या है?');
    await dialog.locator('button[type="submit"]').click();
    await page.waitForTimeout(1000);
    const txt = await dialog.innerText();
    expect(txt).not.toContain('MCP Tool');
    expect(txt).not.toContain('get_daily_panchang');
    await dialog.getByRole('button', { name: /close/i }).last().click();

    // Reset account preference back to English so other tests stay deterministic
    await page.goto(`${BASE}/`);
    await page.getByTestId('language-selector').first().selectOption('en');
    await page.waitForTimeout(600);
    await expect(page.locator('html')).toHaveAttribute('data-lang', 'en');
  });

  test('Superadmin retains admin/admin@123 access and displays multilingual Translation Coverage UI', async ({ page }) => {
    await page.goto(`${BASE}/superadmin/login`);
    await page.locator('#admin-email').fill(ADMIN_EMAIL);
    await page.locator('#admin-password').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/superadmin$/, { timeout: 15000 });

    await page.goto(`${BASE}/superadmin/scriptures`);
    await expect(page.getByRole('columnheader', { name: /translations/i })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('table').getByText('HGL').first()).toBeVisible();
    await expect(page.getByRole('table').getByText('SA').first()).toBeVisible();
  });
});
