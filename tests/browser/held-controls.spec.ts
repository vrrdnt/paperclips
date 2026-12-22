import { openGame } from './openGame';
import { expect, test, type Page } from '@playwright/test';

test.use({ hasTouch: true });

async function start(page: Page) {
  const epoch = new Date('2026-09-13T00:00:00Z');
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch);
  await openGame(page);
  const make = page.getByRole('button', { name: 'Make Paperclip', exact: true });
  await make.hover();
  const clips = page.locator('.header-clip-number');
  await expect(clips).toHaveText('0');
  return { make, clips };
}

test('releasing a real mouse hold does not add a final purchase', async ({ page }) => {
  const { make, clips } = await start(page);
  await page.mouse.down();
  await page.clock.runFor(1100);
  await expect(clips).toHaveText('2');
  await page.mouse.up();
  await page.clock.runFor(600);
  await expect(clips).toHaveText('2');
  await make.click();
  await expect(clips).toHaveText('3');
});

test('dragging the pointer off a held control stops purchases even with pointer capture', async ({ page }) => {
  const { make, clips } = await start(page);
  await page.mouse.down();
  await page.clock.runFor(550);
  await expect(clips).toHaveText('1');
  await page.mouse.move(4, 4);
  await page.clock.runFor(1600);
  await page.mouse.up();
  await expect(clips).toHaveText('1');
  await make.press('Enter');
  await expect(clips).toHaveText('2');
});

test('a canceled press and a different pointer cannot trigger purchases', async ({ page }) => {
  const { make, clips } = await start(page);
  const pointer = { pointerId: 41, pointerType: 'touch', isPrimary: true, button: 0 };
  await make.dispatchEvent('pointerdown', pointer);
  await make.dispatchEvent('pointerup', { ...pointer, pointerId: 42, isPrimary: false });
  await page.clock.runFor(700);
  await expect(clips).toHaveText('1');
  await make.dispatchEvent('pointercancel', pointer);
  await page.clock.runFor(1200);
  await expect(clips).toHaveText('1');
  await make.dispatchEvent('pointerdown', pointer);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.clock.runFor(1200);
  await make.dispatchEvent('pointerup', pointer);
  await make.dispatchEvent('click');
  await expect(clips).toHaveText('1');
  await make.tap();
  await expect(clips).toHaveText('2');
});

test('scrolling a control away prevents a held mouse from clicking through the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  const { clips } = await start(page);
  await page.mouse.down();
  await page.evaluate(() => window.scrollBy(0, 120));
  await page.clock.runFor(1100);
  await page.mouse.up();
  await expect(clips).toHaveText('0');
});
