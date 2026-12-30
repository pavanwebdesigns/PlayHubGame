import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

function board(page: Page) {
  return page.locator('[data-original-slot]');
}

async function startGame(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/originals/number-memory/');
  const play = board(page).getByRole('button', { name: 'Play', exact: true });
  await expect(play).toBeVisible();
  await expect(async () => {
    if (await play.isVisible()) await play.click();
    await expect(page.getByText(/^Level /)).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 12_000 });
}

async function shownDigits(page: Page) {
  const digits = board(page).locator('[aria-hidden="true"].break-all');
  await expect(digits).toBeVisible({ timeout: 8000 });
  return (await digits.innerText()).replace(/\s/g, '');
}

async function waitKeypad(page: Page) {
  await expect(page.getByLabel('Number keypad')).toBeVisible({ timeout: 12_000 });
}

async function typeDigits(page: Page, digits: string) {
  for (const digit of digits) {
    await page.getByRole('button', { name: digit, exact: true }).click();
  }
}

function wrongAnswer(prompt: string) {
  return [...prompt].map((digit) => (digit === '0' ? '1' : '0')).join('');
}

async function clearShow(page: Page) {
  const prompt = await shownDigits(page);
  await waitKeypad(page);
  await typeDigits(page, prompt);
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText('Correct', { exact: true })).toBeVisible();
  return prompt;
}

async function hideTab(page: Page, hidden: boolean) {
  await page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (value ? 'hidden' : 'visible'),
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

test('number memory intro is in the HTML and axe-clean', async ({ page }) => {
  await page.goto('/originals/number-memory/');
  await expect(page.getByRole('heading', { level: 1, name: 'Number memory' })).toBeVisible();
  await expect(page.getByText('Draft. This page stays out of search until it is published.')).toBeVisible();
  await expect(board(page).getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  const html = await page.content();
  expect(html).toContain('Each clear round adds one digit');
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
});

test('countdown, keypad, and keyboard complete a miss without a phone field', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) > 500, 'phone keypad');
  await startGame(page);
  const prompt = await shownDigits(page);
  await waitKeypad(page);
  await expect(board(page).locator('input')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Submit' })).toBeDisabled();
  await page.getByRole('button', { name: '1', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Submit' })).toBeDisabled();
  await page.getByRole('button', { name: 'Delete' }).click();
  await typeDigits(page, wrongAnswer(prompt));
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText(/The number was/)).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'digits' })).toBeVisible({
    timeout: 4000,
  });
  await expect(page.getByText(/The number was .+ You typed/)).toBeVisible();
});

test('desktop keyboard can submit without an input', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1000, 'desktop keyboard');
  await startGame(page);
  const prompt = await shownDigits(page);
  await waitKeypad(page);
  for (const digit of wrongAnswer(prompt)) await page.keyboard.press(digit);
  await page.keyboard.press('Enter');
  await expect(page.getByText(/The number was/)).toBeVisible();
});

test('keypad works with Tab Space, a click without a pointer, and Enter on Delete', async ({
  page,
}) => {
  await startGame(page);
  await shownDigits(page);
  await waitKeypad(page);
  await page.getByRole('button', { name: '1', exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(board(page).locator('p.min-h-12')).toHaveText('1');
  await page.getByRole('button', { name: '2', exact: true }).dispatchEvent('click');
  await expect(board(page).locator('p.min-h-12')).toHaveText('12');
  await page.getByRole('button', { name: 'Delete' }).focus();
  await page.keyboard.press('Enter');
  await expect(board(page).locator('p.min-h-12')).toHaveText('1');
  await expect(page.getByText(/The number was/)).toHaveCount(0);
  const keyHeight = await page.getByRole('button', { name: '1', exact: true }).evaluate((node) => {
    return node.getBoundingClientRect().height;
  });
  expect(keyHeight).toBeGreaterThanOrEqual(56);
});

test('pause keeps the current length, and a hidden show draws a new number', async ({ page }) => {
  test.setTimeout(60_000);
  await startGame(page);
  await clearShow(page);
  await clearShow(page);
  const five = await shownDigits(page);
  expect(five).toHaveLength(5);
  await hideTab(page, true);
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  await expect(page.getByText(five, { exact: true })).toBeHidden();
  await hideTab(page, false);
  await page.getByRole('button', { name: 'Continue' }).click();
  const redrawn = await shownDigits(page);
  expect(redrawn).toHaveLength(5);
  expect(redrawn).not.toBe(five);

  await waitKeypad(page);
  await typeDigits(page, redrawn);
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText('Correct', { exact: true })).toBeVisible();
  await shownDigits(page);
  await waitKeypad(page);
  await page.getByRole('button', { name: redrawn[0] ?? '0', exact: true }).click();
  await hideTab(page, true);
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  await hideTab(page, false);
  await page.getByRole('button', { name: 'Continue' }).click();
  await waitKeypad(page);
  await expect(board(page).locator('p.min-h-12')).toHaveText(redrawn[0] ?? '0');
  await expect(page.getByText('Level 6')).toBeVisible();
});

test('a 16-digit number fits at 390 px', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) > 500, 'phone width');
  test.setTimeout(180_000);
  await startGame(page);
  for (let round = 0; round < 13; round += 1) {
    await clearShow(page);
  }
  const digits = await shownDigits(page);
  expect(digits).toHaveLength(16);
  const overflow = await board(page).evaluate((node) => {
    const text = node.querySelector('.break-all');
    if (!(text instanceof HTMLElement)) return true;
    return text.scrollWidth > text.clientWidth + 1;
  });
  expect(overflow).toBe(false);
  const pageOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  expect(pageOverflow).toBe(false);
});

test('title, card, and keypad fit in 390 by 844', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) > 500, 'phone width');
  await startGame(page);
  await shownDigits(page);
  await waitKeypad(page);
  const fits = await page.evaluate(() => {
    const heading = document.querySelector('h1');
    const card = document.querySelector('[data-game-phase]');
    const keypad = document.querySelector('[aria-label="Number keypad"]');
    if (!heading || !card || !keypad) return false;
    return [heading, card, keypad].every((node) => {
      const box = node.getBoundingClientRect();
      return box.top >= 0 && box.bottom <= 844;
    });
  });
  expect(fits).toBe(true);
});
