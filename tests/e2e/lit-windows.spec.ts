import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { computeBoardLayout, getGridSpec } from '../../lib/brain/lit-windows';

const SAVE_KEY = 'ph:brain:lit-windows:v1';

async function markPracticeDone(page: Page) {
  await page.addInitScript((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({
        practiceDone: true,
        lastRunFinalN: 4,
        bestScore: 0,
        runsCompleted: 0,
        lastTen: [],
        settings: { sound: false, music: false, vibration: false },
      }),
    );
  }, SAVE_KEY);
}

function board(page: Page) {
  return page.locator('[data-lw-board]');
}

async function waitPhase(page: Page, phase: string, floor?: number) {
  await expect(board(page)).toHaveAttribute('data-lw-phase', phase, { timeout: 10_000 });
  if (floor != null) await expect(board(page)).toHaveAttribute('data-lw-floor', String(floor));
}

async function tapYellowByKeyboard(page: Page) {
  await expect(board(page)).toHaveAttribute('data-lw-phase', /tip_pink|lowering|showing|input/, {
    timeout: 10_000,
  });
  const tip = page.getByRole('button', { name: 'Continue' });
  if ((await board(page).getAttribute('data-lw-phase')) === 'tip_pink') await tip.click();
  await waitPhase(page, 'input');
  const yellow = ((await board(page).getAttribute('data-lw-yellow')) ?? '')
    .split(',')
    .filter(Boolean)
    .map(Number);
  const cols = Number(await board(page).getAttribute('data-lw-cols'));
  let focus = 0;
  for (const target of yellow) {
    const tr = Math.floor(target / cols);
    const tc = target % cols;
    let r = Math.floor(focus / cols);
    let c = focus % cols;
    while (c !== tc) {
      await page.keyboard.press(c < tc ? 'ArrowRight' : 'ArrowLeft');
      c += c < tc ? 1 : -1;
    }
    while (r !== tr) {
      await page.keyboard.press(r < tr ? 'ArrowDown' : 'ArrowUp');
      r += r < tr ? 1 : -1;
    }
    await page.keyboard.press('Enter');
    focus = target;
  }
}

async function playFloors(page: Page, floors: number) {
  for (let floor = 1; floor <= floors; floor += 1) {
    await tapYellowByKeyboard(page);
  }
}

async function expectStartAboveNav(page: Page) {
  const start = page.getByRole('button', { name: 'Start' });
  const startBox = await start.boundingBox();
  const navBox = await page.locator('.bottom-nav').boundingBox();
  const cardBox = await page.locator('.lw-stage').boundingBox();
  expect(startBox).toBeTruthy();
  expect(cardBox).toBeTruthy();
  expect(startBox!.y + startBox!.height).toBeLessThanOrEqual(cardBox!.y + cardBox!.height + 0.5);
  if (navBox) expect(startBox!.y + startBox!.height).toBeLessThanOrEqual(navBox.y);
  const lines = page.locator('.lw-title-heading, .lw-title-sub');
  const count = await lines.count();
  for (let i = 0; i < count; i += 1) {
    const line = await lines.nth(i).boundingBox();
    if (!line) continue;
    expect(line.y + line.height).toBeLessThanOrEqual(startBox!.y + 0.5);
  }
}

async function restoreWindow(page: Page) {
  await page.evaluate(async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
  });
}

test('lit windows title is draft, own screen, and axe-clean', async ({ page }) => {
  await page.goto('/originals/lit-windows/');
  await expect(page.getByRole('heading', { level: 1, name: 'Lit Windows' })).toBeVisible();
  await expect(page.getByText('Draft. This page stays out of search until it is published.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toHaveCount(0);
  const html = await page.content();
  expect(html).toContain('rel="canonical" href="https://playhubplace.com/originals/lit-windows/"');
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
});

test('keyboard can finish a full run', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await markPracticeDone(page);
  await page.goto('/originals/lit-windows/');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('[data-immersive="true"]')).toBeVisible();
  await playFloors(page, 12);
  await expect(page.getByText('Your tower tonight')).toBeVisible({ timeout: 10_000 });
  await expect(board(page)).toHaveAttribute('data-lw-screen', 'gameover');
});

test('pause while the pattern is visible deals a new pattern on resume', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await markPracticeDone(page);
  await page.goto('/originals/lit-windows/');
  await page.getByRole('button', { name: 'Start' }).click();
  await waitPhase(page, 'showing', 1);
  await expect(page.getByRole('button', { name: 'Leave' })).toHaveCount(0);
  const first = await board(page).getAttribute('data-lw-yellow');
  await page.getByRole('button', { name: 'Pause game' }).focus();
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await expect(page.getByText('Pattern hidden. A fresh pattern will appear when you resume.')).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await waitPhase(page, 'showing', 1);
  const second = await board(page).getAttribute('data-lw-yellow');
  expect(second).not.toBe(first);
});

test('challenge link and a bad challenge link', async ({ page }) => {
  await markPracticeDone(page);
  await page.goto('/originals/lit-windows/?seed=77&n=5&beat=1200');
  await expect(page.getByText('Score to beat: 1,200')).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(board(page)).toHaveAttribute('data-lw-seed', '77');
  await expect(board(page)).toHaveAttribute('data-lw-start-n', '5');
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Restart run' })).toHaveCount(0);

  await page.goto('/originals/lit-windows/?seed=77&n=99&beat=1200');
  await expect(page.getByText('Score to beat:')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
});

test('taps still hit after resize and after entering full screen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await markPracticeDone(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/originals/lit-windows/');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('[data-immersive="true"]')).toBeVisible();
  await waitPhase(page, 'input', 1);
  const canvas = page.locator('.lw-canvas');
  let box = await canvas.boundingBox();
  expect(box).toBeTruthy();
  let n = Number(await board(page).getAttribute('data-lw-n'));
  let yellow = Number(((await board(page).getAttribute('data-lw-yellow')) ?? '').split(',')[0]);
  let grid = getGridSpec(n);
  let layout = computeBoardLayout(
    Math.max(320, Math.round(box!.width)),
    Math.round(box!.height),
    grid.cols,
    grid.rows,
  );
  let cell = layout.cells[yellow];
  expect(cell).toBeTruthy();
  await page.mouse.click(box!.x + cell!.x + cell!.w / 2, box!.y + cell!.y + cell!.h / 2);
  await expect(page.locator('.lw-hud-value').nth(2)).not.toHaveText('0');

  await page.evaluate(() => document.exitFullscreen?.());
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await restoreWindow(page);
  await page.setViewportSize({ width: 375, height: 553 });
  await page.getByRole('button', { name: 'Resume' }).click();
  await waitPhase(page, 'input', 1);
  box = await canvas.boundingBox();
  expect(box).toBeTruthy();
  n = Number(await board(page).getAttribute('data-lw-n'));
  yellow = Number(((await board(page).getAttribute('data-lw-yellow')) ?? '').split(',')[1] ?? (await board(page).getAttribute('data-lw-yellow'))?.split(',')[0]);
  grid = getGridSpec(n);
  layout = computeBoardLayout(
    Math.max(320, Math.round(box!.width)),
    Math.round(box!.height),
    grid.cols,
    grid.rows,
  );
  cell = layout.cells[yellow];
  expect(cell).toBeTruthy();
  expect(layout.cellSize).toBeGreaterThanOrEqual(44);
  await page.mouse.click(box!.x + cell!.x + cell!.w / 2, box!.y + cell!.y + cell!.h / 2);
});

test('screenshots at the four sizes', async ({ page }) => {
  test.setTimeout(360_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await markPracticeDone(page);
  mkdirSync('tests/e2e/screenshots', { recursive: true });
  const sizes = [
    { w: 360, h: 640 },
    { w: 375, h: 553 },
    { w: 390, h: 844 },
    { w: 1440, h: 900 },
  ];
  for (const size of sizes) {
    await restoreWindow(page);
    await page.setViewportSize({ width: size.w, height: size.h });
    await page.goto('/originals/lit-windows/');
    const start = page.getByRole('button', { name: 'Start' });
    await expect(start).toBeVisible();
    const startBox = await start.boundingBox();
    const navBox = await page.locator('.bottom-nav').boundingBox();
    expect(startBox).toBeTruthy();
    if (navBox) expect(startBox!.y + startBox!.height).toBeLessThanOrEqual(navBox.y);
    await page.screenshot({
      path: `tests/e2e/screenshots/lit-windows-title-${size.w}x${size.h}.png`,
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Start' }).click();
    await playFloors(page, 5);
    await waitPhase(page, 'showing', 6);
    await expect(page.getByText('Score', { exact: true })).toBeVisible();
    if (size.w === 375 && size.h === 553) {
      const canvas = page.locator('.lw-canvas');
      const box = await canvas.boundingBox();
      expect(box).toBeTruthy();
      const n = Number(await board(page).getAttribute('data-lw-n'));
      const grid = getGridSpec(n);
      const layout = computeBoardLayout(
        Math.max(320, Math.round(box!.width)),
        Math.round(box!.height),
        grid.cols,
        grid.rows,
      );
      expect(layout.cellSize).toBeGreaterThanOrEqual(44);
      expect(layout.topHudH + layout.craneClearance + layout.bottomReserved).toBeLessThanOrEqual(225);
    }
    await page.screenshot({
      path: `tests/e2e/screenshots/lit-windows-floor6-${size.w}x${size.h}.png`,
    });
    await tapYellowByKeyboard(page);
    for (let floor = 7; floor <= 11; floor += 1) {
      await waitPhase(page, 'showing', floor);
      await tapYellowByKeyboard(page);
    }
    await waitPhase(page, 'showing', 12);
    await page.screenshot({
      path: `tests/e2e/screenshots/lit-windows-floor12-${size.w}x${size.h}.png`,
    });
    await tapYellowByKeyboard(page);
    await expect(page.getByText('Your tower tonight')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Leave' })).toBeVisible();
    await expect(page.locator('.lw-stat-num').nth(2)).not.toHaveText('—');
    await page.screenshot({
      path: `tests/e2e/screenshots/lit-windows-result-${size.w}x${size.h}.png`,
    });
  }
});

test('header search and originals link keep their keys', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/originals/lit-windows/');
  const search = page.getByLabel('Search games');
  await search.click();
  await page.keyboard.type('car race');
  await expect(search).toHaveValue('car race');
  await expect(board(page)).toHaveAttribute('data-lw-screen', 'title');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await page.getByRole('link', { name: 'PlayHub Originals' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/originals\/$/);
});

test('card screenshots at 390x664 and 412x780', async ({ browser }) => {
  test.setTimeout(360_000);
  mkdirSync('tests/e2e/screenshots', { recursive: true });
  const sizes = [
    { w: 390, h: 664 },
    { w: 412, h: 780 },
  ];
  for (const size of sizes) {
    const context = await browser.newContext({
      baseURL: 'http://127.0.0.1:4183',
      viewport: { width: size.w, height: size.h },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await markPracticeDone(page);

    await page.goto('/originals/lit-windows/');
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    await expectStartAboveNav(page);
    await page.screenshot({
      path: `tests/e2e/screenshots/lit-windows-card-title-${size.w}x${size.h}.png`,
    });

    await page.goto('/originals/lit-windows/?seed=77&n=5&beat=13200');
    await expect(page.getByText('Score to beat: 13,200')).toBeVisible();
    await expectStartAboveNav(page);
    await page.screenshot({
      path: `tests/e2e/screenshots/lit-windows-card-challenge-title-${size.w}x${size.h}.png`,
    });

    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('[data-immersive="true"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Leave' })).toHaveCount(0);
    await playFloors(page, 12);
    await expect(page.getByText('Your tower tonight')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Leave' })).toBeVisible();
    await expect(page.locator('.lw-stat-num').nth(2)).not.toHaveText('—');
    await page.screenshot({
      path: `tests/e2e/screenshots/lit-windows-card-challenge-result-${size.w}x${size.h}.png`,
    });

    await page.getByRole('button', { name: 'Leave' }).click();
    await expect(board(page)).toHaveAttribute('data-lw-screen', 'title');
    await expect(page.getByText(/Last score:/)).toBeVisible();
    await expect(page.getByText(/Best score:/)).toBeVisible();
    await expectStartAboveNav(page);
    await page.screenshot({
      path: `tests/e2e/screenshots/lit-windows-card-after-leave-${size.w}x${size.h}.png`,
    });

    await page.goto('/originals/lit-windows/');
    await page.getByRole('button', { name: 'Start' }).click();
    await playFloors(page, 12);
    await expect(page.getByText('Your tower tonight')).toBeVisible({ timeout: 10_000 });
    await page.screenshot({
      path: `tests/e2e/screenshots/lit-windows-card-result-${size.w}x${size.h}.png`,
    });
    await context.close();
  }
});
