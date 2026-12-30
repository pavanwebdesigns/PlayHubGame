import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('night lane intro is in the HTML and axe-clean', async ({ page }) => {
  await page.goto('/originals/night-lane/');
  await expect(page.getByRole('heading', { level: 1, name: 'Night Lane' })).toBeVisible();
  await expect(page.getByText('Draft. This page stays out of search until it is published.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
});

test('play enters full screen, pause hides the lane, Continue keeps going', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/originals/night-lane/');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.locator('[data-immersive="true"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Left' })).toBeVisible({ timeout: 8000 });
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('button', { name: 'Left' })).toBeVisible();
});
