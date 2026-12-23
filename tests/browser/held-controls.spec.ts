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

test('releasing before the first repeat cancels when a resize shifts the purchase', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  const { make, clips } = await start(page);
  const before = (await make.boundingBox())!;
  await page.mouse.down();
  await page.setViewportSize({ width: 800, height: 850 });
  const after = (await make.boundingBox())!;
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(10);
  await page.mouse.up();
  await expect(clips).toHaveText('0');
  await make.tap();
  await expect(clips).toHaveText('1');
});

test('a shrinking or covered purchase cannot repeat from under a captured pointer', async ({ page }) => {
  const { make, clips } = await start(page);
  await page.mouse.down();
  await make.evaluate(button => {
    button.style.minWidth = '0';
    button.style.width = '48px';
  });
  await page.clock.runFor(1300);
  await page.mouse.up();
  await expect(clips).toHaveText('0');
  await make.evaluate(button => button.removeAttribute('style'));
  await make.hover();
  await page.mouse.down();
  await page.evaluate(() => {
    const overlay = document.createElement('div');
    overlay.id = 'cover';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999';
    document.body.append(overlay);
  });
  await page.clock.runFor(1100);
  await page.mouse.up();
  await expect(clips).toHaveText('0');
  await page.locator('#cover').evaluate(overlay => overlay.remove());
  await make.click();
  await expect(clips).toHaveText('1');
});

test('a touch that ends outside the movement allowance cannot click without a move event', async ({ page }) => {
  const { make, clips } = await start(page);
  const rect = (await make.boundingBox())!;
  const pointer = {
    pointerId: 38, pointerType: 'touch', isPrimary: true, button: 0,
    clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2,
  };
  await make.dispatchEvent('pointerdown', pointer);
  await make.dispatchEvent('pointerup', { ...pointer, clientX: pointer.clientX + 24 });
  await make.dispatchEvent('click', { detail: 1 });
  await expect(clips).toHaveText('0');
  await make.tap();
  await expect(clips).toHaveText('1');
});

test('keyboard activation during a hold does not turn the release into another purchase', async ({ page }) => {
  const { make, clips } = await start(page);
  await page.mouse.down();
  await page.clock.runFor(550);
  await expect(clips).toHaveText('1');
  await make.press('Enter');
  await expect(clips).toHaveText('2');
  await page.mouse.up();
  await expect(clips).toHaveText('2');
  await make.press('Space');
  await expect(clips).toHaveText('3');
  await make.click();
  await expect(clips).toHaveText('4');
});

test('a short inspection cancels a panel hold and accepts a new hold inside the dialog', async ({ page }) => {
  const { make, clips } = await start(page);
  await page.mouse.down();
  await page.clock.runFor(100);
  const inspect = page.locator('.workshop-open');
  await inspect.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  // The original target is back under the pointer before its delay expires.
  await page.clock.runFor(1100);
  await page.mouse.up();
  await expect(clips).toHaveText('0');
  await inspect.press('Enter');
  const inside = dialog.getByRole('button', { name: 'Make Paperclip', exact: true });
  await inside.hover();
  await page.mouse.down();
  await page.clock.runFor(1100);
  await page.mouse.up();
  await expect(clips).toHaveText('2');
  await page.keyboard.press('Escape');
  await make.tap();
  await expect(clips).toHaveText('3');
});
