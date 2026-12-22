import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('offscreen fleet tabs stop painting and resume with the live battle', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const epoch = new Date('2026-09-13T00:00:00Z');
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch);
  const save = JSON.parse(readFileSync('dev-saves/06-phase3-space.json', 'utf8'));
  await page.addInitScript(save => {
    localStorage.setItem('upc_v2', JSON.stringify(save));
    const original = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (this.canvas.matches('.combat-canvas') && w === 310 && h === 150) {
        this.canvas.dataset.paints = String(Number(this.canvas.dataset.paints ?? 0) + 1);
      }
      original.call(this, x, y, w, h);
    };
  }, { ...save, probeCount: 1e8, drifterCount: 2e6, probeHaz: 10, randomState: 123 });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Fleet' }).click();
  await page.clock.runFor(1000);
  const canvas = page.locator('.combat-canvas');
  await expect(canvas).toBeVisible();
  const paints = async () => Number(await canvas.getAttribute('data-paints'));
  const first = await paints();
  expect(first).toBeGreaterThan(0);
  await page.clock.runFor(500);
  const second = await paints();
  expect(second).toBeGreaterThan(first);
  // A 50 ms simulation step never needs three identical 60 Hz paints.
  expect(second - first).toBeLessThanOrEqual(11);
  await page.getByRole('tab', { name: 'Production' }).click();
  await expect(canvas).toBeHidden();
  const hidden = await paints();
  await page.clock.runFor(500);
  expect(await paints()).toBe(hidden);
  await page.getByRole('tab', { name: 'Fleet' }).click();
  await expect.poll(paints).toBeGreaterThan(hidden);
});

test('reduced motion keeps tournament results and phase news without flashes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(save => {
    localStorage.setItem('upc_v2', save);
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
  }, readFileSync('dev-saves/03-phase1-late.json', 'utf8'));
  await page.goto('/');
  await page.getByRole('button', { name: /^Run Tournament / }).click();
  await expect(page.locator('.payoff-grid tbody td')).toHaveCount(4);
  const highlighted = page.locator('.payoff-grid td[data-highlighted]');
  await expect(highlighted).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(highlighted).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(highlighted).toHaveCount(0);
  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    game.state.humanFlag = 0;
    game.publish();
  });
  await expect(page.locator('.phase-transition')).toBeVisible();
  await expect(page.locator('.phase-transition')).toHaveCSS('animation-name', 'none');
});
