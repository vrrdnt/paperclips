import { openGame } from './openGame';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const initial = JSON.parse(readFileSync('dev-saves/03-phase1-late.json', 'utf8'));
initial.projectFlags[220] = 1;

async function prepare(page: Page, width: number) {
  await page.setViewportSize({ width, height: width < 768 ? 568 : 720 });
  await page.addInitScript(state => {
    let now = 1789200000000;
    Date.now = () => now;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(state));
    Object.defineProperty(document, 'referrer', { value: 'android-app://ps.papercli.app/' });
    window.addEventListener('return-to-game', () => {
      function visible(value: string) {
        Object.defineProperty(document, 'visibilityState', { configurable: true, value });
        document.dispatchEvent(new Event('visibilitychange'));
      }
      visible('hidden');
      now += 300000;
      // Force a yield after each budget check. Freeze the page before
      // the queued work can run so input checks are independent of CPU speed.
      const real = performance.now;
      let cpu = 0;
      performance.now = () => cpu += 13;
      try {
        visible('visible');
        document.dispatchEvent(new Event('freeze'));
      } finally { performance.now = real; }
    });
  }, initial);
  await openGame(page);
  await expect(page.locator('[data-header-actions]')).toBeVisible();
}

async function interrupt(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event('return-to-game')));
  const status = page.getByRole('progressbar', { name: 'Reconciling autonomous activity' });
  await expect(status).toBeVisible();
  await expect(status).toBeInViewport({ ratio: 1 });
  expect(await status.evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return document.elementFromPoint(x + width / 2, y + height / 2) === el;
  })).toBe(true);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(status).toBeVisible();
}

async function finish(page: Page) {
  await page.evaluate(() => document.dispatchEvent(new Event('resume')));
  await expect(page.locator('.autonomous-overlay')).toHaveCount(0);
  await expect(page.locator('[inert]')).toHaveCount(0);
  expect(await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    return game.state.ticks;
  })).toBe(initial.ticks + 30000);
}

for (const width of [320, 1280]) {
  test(`a return keeps the import draft and prevents early confirmation at ${width}px`, async ({ page }) => {
    await prepare(page, width);
    const more = page.locator('[data-header-actions]');
    await more.click();
    await page.getByRole('button', { name: 'Import save' }).click();
    const field = page.getByRole('textbox', { name: 'Save string' });
    const draft = readFileSync('dev-saves/01-phase1-start.json').toString('base64');
    await field.fill(draft);
    const confirm = page.getByRole('button', { name: 'Import', exact: true });
    await confirm.focus();
    const entry = await page.evaluate(() => history.state.paperclipsOverlay);
    await interrupt(page);
    // Deliver an activation already queued on the old dialog.
    await page.locator('.save-actions .btn-primary').evaluate(button => (button as HTMLButtonElement).click());
    await finish(page);
    await expect(field).toHaveValue(draft);
    await expect(confirm).toBeFocused();
    expect(await page.evaluate(() => history.state.paperclipsOverlay)).toBe(entry);
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(more).toBeFocused();
  });
}

test('Back can close a covered dialog without unlocking the page or losing keyboard focus', async ({ page }) => {
  await prepare(page, 390);
  const more = page.locator('[data-header-actions]');
  await more.click();
  await page.getByRole('button', { name: 'Import save' }).click();
  await expect(page.getByRole('textbox', { name: 'Save string' })).toBeFocused();
  await interrupt(page);
  await page.goBack();
  await expect(page.locator('.save-dialog')).toHaveCount(0);
  await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden');
  await expect(page.getByRole('progressbar')).toBeVisible();
  await finish(page);
  await expect(more).toBeFocused();
  await expect(page.locator('html')).toHaveCSS('overflow-y', 'scroll');
});

test('returning to a regular control preserves keyboard focus without adding a history entry', async ({ page }) => {
  await prepare(page, 390);
  const more = page.locator('[data-header-actions]');
  await more.focus();
  const length = await page.evaluate(() => history.length);
  await interrupt(page);
  await finish(page);
  await expect(more).toBeFocused();
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  expect(await page.evaluate(() => history.length)).toBe(length);
});

test.describe('touch input', () => {
  test.use({ hasTouch: true });
  test('a price draft survives recovery without changing earlier sales', async ({ page }) => {
    await prepare(page, 390);
    const price = page.getByRole('textbox', { name: 'Price per clip value' });
    await price.fill('0.49');
    await interrupt(page);
    await finish(page);
    await expect(price).toBeFocused();
    await expect(price).toHaveValue('0.49');
    const current = () => page.evaluate(async () => {
      const path = '/src/game/runtime.ts';
      return (await import(path)).game.state.margin;
    });
    expect(await current()).toBe(initial.margin);
    await price.press('Enter');
    expect(await current()).toBe(.49);
  });
});
