import { openGame } from './openGame';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

for (const density of ['auto', 'compact', 'comfortable']) {
  test(`the late-game total fits beside all three actions through rotation in ${density}`, async ({ page }) => {
    const save = JSON.parse(readFileSync('dev-saves/07-phase3-endgame.json', 'utf8'));
    await page.addInitScript(({ save, density }) => {
      Date.now = () => 1789200000000;
      window.setInterval = (() => 0) as unknown as typeof window.setInterval;
      localStorage.setItem('paperclips.density', density);
      localStorage.setItem('upc_v2', JSON.stringify(save));
    }, { save: { ...save, clips: 3e54, completedMapCells: ['1:1'] }, density });
    await page.setViewportSize({ width: 320, height: 568 });
    await openGame(page);
    const header = page.locator('.app-header');
    await expect(header.getByRole('button', { name: 'Artifact map' })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const counter = header.locator('.header-clip-count');
    const display = header.locator('.header-clip-number:visible');
    for (const width of [320, 380, 390, 412, 712, 1280, 320]) {
      await page.setViewportSize({ width, height: width === 712 ? 320 : 568 });
      await expect.poll(() => counter.evaluate(el => {
        const n = el.querySelector<HTMLElement>('.header-clip-number')!;
        const unit = el.querySelector<HTMLElement>('.header-clip-unit')!;
        const bounds = el.getBoundingClientRect();
        const fits = (inner: HTMLElement) => inner.scrollWidth <= inner.clientWidth + 1 &&
          inner.getBoundingClientRect().right <= bounds.right + 1 && inner.getBoundingClientRect().left >= bounds.left - 1;
        return fits(n) && fits(unit) && n.clientHeight < 26 &&
          el.scrollWidth <= el.clientWidth + 1 && el.closest('header')!.clientHeight <= 70;
      }), `sticky total at ${width}px`).toBe(true);
      await expect(counter).toHaveAccessibleName('3.0 septendecillion clips');
      if (width >= 712) await expect(display).toHaveText('3.0 septendecillion');
      if (width === 320) await expect(display).toHaveText('3.0E54');
    }
    await page.evaluate(async () => {
      const path = '/src/game/runtime.ts';
      const { game } = await import(path);
      game.state.clips = 1;
      game.publish();
    });
    await expect(display).toHaveText('1');
    await expect(counter).toHaveAccessibleName('1 clip');
  });
}
