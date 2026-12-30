import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('number memory intro is in the HTML and axe-clean', async ({ page }) => {
  await page.goto('/originals/number-memory/');
  const slot = page.locator('[data-original-slot]');
  await expect(page.getByRole('heading', { level: 1, name: 'Number memory' })).toBeVisible();
  await expect(page.getByText('Draft. This page stays out of search until it is published.')).toBeVisible();
  await expect(slot.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  const html = await page.content();
  expect(html).toContain('Each clear round adds one digit');
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
});

test('countdown, keypad, and keyboard complete a miss without a phone field', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) > 500, 'phone keypad');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/originals/number-memory/');
  const slot = page.locator('[data-original-slot]');
  await slot.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByLabel('Number keypad')).toBeVisible({ timeout: 8000 });
  await expect(slot.locator('input')).toHaveCount(0);
  await page.getByRole('button', { name: '1' }).click();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText(/The number was/)).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'digits' })).toBeVisible({
    timeout: 4000,
  });
});

test('desktop keyboard can submit without an input', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1000, 'desktop keyboard');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/originals/number-memory/');
  const slot = page.locator('[data-original-slot]');
  await slot.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByLabel('Number keypad')).toBeVisible({ timeout: 8000 });
  await page.keyboard.press('9');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/The number was/)).toBeVisible();
});
