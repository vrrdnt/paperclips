import { openGame } from './openGame';
import { openPausedWorkshop } from './openPausedWorkshop';
import { expect, test } from '@playwright/test';
import { THEMES } from '../../src/browser/theme';
import { gearFor } from '../../src/components/workshop/machine';
import { makeInitialState } from '../../src/game/state';
import { buyWire, clipClick, makeClipper, makeMegaClipper } from '../../src/game/actions';
import { purchaseProject } from '../../src/game/projects';

test.describe('machine close-ups', () => {
  test.use({ deviceScaleFactor: 2, viewport: { width: 1280, height: 900 }, reducedMotion: 'no-preference' });
  for (const view of ['Wire', 'Belt']) {
    test(`the last turn of wire and the fourth clip on the ${view} view`, async ({ page }) => {
      await openPausedWorkshop(page, { clips: 3, wire: 8 });
      await page.locator('.workshop').click();
      const dialog = page.locator('.machine-dialog');
      await dialog.getByRole('button', { name: view, exact: true }).click();
      await dialog.getByRole('button', { name: 'Make Paperclip', exact: true }).click();
      await page.clock.runFor(384);
      if (view === 'Wire') await expect(dialog.locator('.workshop-wire')).toHaveAttribute('stroke-dasharray', '14 100');
      else await expect(dialog.locator('.workshop-drop')).toHaveCount(1);
      await expect(dialog.locator('.machine-figure')).toHaveScreenshot(`detail-${view.toLowerCase()}.png`, { scale: 'device' });
    });
  }
});

test.describe('twin press stroke', () => {
  test.use({ deviceScaleFactor: 1.5, viewport: { width: 1280, height: 880 }, reducedMotion: 'no-preference' });
  for (const [position, angle] of [['open', 0], ['closed', 45], ['opening', 64]] as const) {
    test(`the hydraulic heads are ${position} inside the frame`, async ({ page }) => {
      const state = { ...makeInitialState(17), wire: 14375, wireSupply: 15750,
        clipmakerLevel: 85, megaClipperLevel: 34, clipperBoost: 7.5, megaClipperBoost: 2.75,
        projectFlags: { 7: 1, 8: 1, 9: 1, 10: 1, 16: 1, 22: 1, 23: 1, 24: 1, 25: 1, 1001: 1 } };
      const { pitch } = gearFor(state);
      await openPausedWorkshop(page, { ...state, clips: 900 * pitch + Math.ceil(pitch * angle / 360) });
      await page.locator('.workshop').click();
      const dialog = page.locator('.machine-dialog');
      await dialog.getByRole('button', { name: 'Press', exact: true }).click();
      await expect(dialog.locator('.machine-figure')).toHaveScreenshot(`press-${position}.png`, { scale: 'device' });
    });
  }
});

test.describe('production equipment', () => {
  test.use({ deviceScaleFactor: 2, viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  for (const stage of ['crank', 'motor', 'first-mega', 'press']) {
    test(`the ${stage} assembly`, async ({ page }) => {
      const s = makeInitialState(20);
      Object.assign(s, {
        autoClipperFlag: 1, funds: 1e7, wirePurchase: 15, wireCost: 125, compFlag: 1,
        projectsFlag: 1, memory: 200, standardOps: 200000, operations: 200000,
      });
      clipClick(s, 3);
      if (stage !== 'crank') {
        const count = stage === 'motor' ? 8 : 75;
        for (let i = 0; i < count; i++) makeClipper(s);
        for (const id of [1, 7]) expect(purchaseProject(s, id)).toBe(true);
        if (stage === 'press' || stage === 'first-mega') {
          s.projectFlags[15] = 1;
          const fittings = stage === 'press' ? [4, 5, 8, 9, 10, 16, 22, 23, 24, 25, 26, 1001] : [22];
          for (const id of fittings) expect(purchaseProject(s, id)).toBe(true);
          const quantity = stage === 'press' ? 6 : 1;
          for (let i = 0; i < quantity; i++) makeMegaClipper(s);
          expect(s.megaClipperLevel).toBe(quantity);
        }
        buyWire(s);
        clipClick(s, s.wireSupply / 4);
      }
      await page.addInitScript(state => {
        Date.now = () => 1789200000000;
        window.setInterval = (() => 0) as unknown as typeof window.setInterval;
        localStorage.setItem('upc_v2', JSON.stringify(state));
      }, s);
      await openGame(page);
      await expect(page.locator('.workshop')).toHaveScreenshot(`machine-${stage}.png`, { scale: 'device' });
    });
  }
});

for (const width of [390, 800, 1280]) {
  test(`the first three clips load onto the belt at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(() => {
      Date.now = () => 1789200000000;
      window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    });
    await openGame(page);
    const maker = page.getByRole('button', { name: 'Make Paperclip', exact: true });
    const reel = page.locator('.workshop-reel');
    const belt = page.locator('.workshop-belt path[fill="none"]');
    await expect(reel).toBeVisible();
    await expect(belt).toHaveCount(0);
    // Measure clip production after the initial font swap, even when the
    // browser run omits screenshot comparisons.
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`workshop-${width}.png`, { animations: 'disabled', fullPage: true });
    const start = await maker.boundingBox();
    for (let i = 1; i <= 3; i++) {
      await maker.click();
      await expect(page.locator('.header-clip-number')).toHaveText(String(i));
      await expect(page.locator('.header-clip-unit')).toHaveText(i === 1 ? 'clip' : 'clips');
      await expect(belt).toHaveCount(i);
      await expect(reel).toHaveAttribute('transform', `rotate(${10 * i})`);
    }
    expect(await maker.boundingBox()).toEqual(start);
    if (width >= 768) {
      const illustration = await page.locator('.workshop').boundingBox();
      expect(illustration?.height).toEqual((await page.locator('.col-left').boundingBox())?.height);
    }
    await page.evaluate(async () => {
      const runtime = '/src/game/runtime.ts';
      const { game } = await import(runtime);
      game.state.wire = 0;
      game.publish();
    });
    await expect(maker).toBeDisabled();
  });
}

test('the primary action is legible in every workshop theme', async ({ page }) => {
  await openGame(page);
  const maker = page.getByRole('button', { name: 'Make Paperclip', exact: true });
  await page.locator('[data-header-actions]').click();
  for (const theme of THEMES) {
    await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption(theme);
    const contrast = await maker.evaluate(button => {
      const { color, backgroundColor } = getComputedStyle(button);
      function luminance(css: string) {
        const [r, g, b] = css.match(/\d+/g)!.map(Number).map(x => x / 255)
          .map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
        return r * .2126 + g * .7152 + b * .0722;
      }
      const a = luminance(color), b = luminance(backgroundColor);
      return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    });
    expect(contrast, theme).toBeGreaterThanOrEqual(4.5);
  }
});
