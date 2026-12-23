import { expect, test, type Page } from '@playwright/test';
import { makeInitialState } from '../../src/game/state';
import { openGame } from './openGame';

async function openShop(page: Page, width: number) {
  await page.setViewportSize({ width, height: 844 });
  await page.addInitScript(state => {
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    Date.now = () => 1789200000000;
    if (!localStorage.getItem('upc_v2')) {
      localStorage.setItem('upc_v2', JSON.stringify(state));
      localStorage.setItem('upc_v2_saved_at', String(Date.now()));
    }
  }, {
    ...makeInitialState(21), autoClipperFlag: 1, funds: 1e7, wirePurchase: 15, wireCost: 125,
    clips: 20, compFlag: 1, projectsFlag: 1, standardOps: 200000, operations: 200000,
    memory: 200, projectFlags: { 15: 1 }, strategyEngineFlag: 1, investmentEngineFlag: 1,
  });
  await openGame(page);
  await expect(page.locator('.workshop-crank')).toBeVisible();
}

for (const width of [320, 1280]) {
  test(`the workshop follows purchases and reloads with strategy unlocked at ${width}px`, async ({ page }) => {
    await openShop(page, width);
    const small = width < 768;
    const shop = page.locator('.workshop');
    const motor = page.locator('.workshop-motor');
    const loader = page.locator('.workshop-loader');
    const toggle = page.getByRole('button', { name: /WireBuyer/i });
    const buy = page.getByRole('button', { name: /^Buy AutoClipper / });
    const tab = (name: string) => page.getByRole('tab', { name, exact: true }).click();
    const research = (id: number) => page.locator(`[data-reveal-id="project:${id}"] button`).click();
    const original = await shop.boundingBox();
    await buy.click();
    await expect(motor).toBeVisible();
    await expect(page.locator('.workshop-crank')).toHaveCount(0);
    await expect(page.locator('.workshop-counter')).toHaveAttribute('data-count', '1');

    if (small) {
      await tab('Projects');
      await expect(shop).toHaveCount(0);
    }
    for (const id of [1, 4, 5, 7, 8, 9, 10, 1001, 16, 26]) await research(id);
    if (small) await tab('Production');
    for (const part of ['tensioner', 'cooling', 'guard', 'lattice', 'inductor', 'former']) {
      await expect(page.locator(`.workshop-${part}`)).toBeVisible();
    }
    await expect(loader).toHaveAttribute('data-enabled', 'true');
    const arm = await loader.locator('g').getAttribute('transform');
    await toggle.click();
    await expect(loader).toHaveAttribute('data-enabled', 'false');
    await expect(loader.locator('g')).not.toHaveAttribute('transform', arm!);
    await page.evaluate(async () => {
      const path = '/src/game/runtime.ts';
      const actions = '/src/game/actions.ts';
      const { game } = await import(path);
      const { makeClipper } = await import(actions);
      game.act((state: typeof game.state) => {
        for (let i = 1; i < 75; i++) makeClipper(state);
      });
    });
    await expect(page.locator('.workshop-counter')).toHaveAttribute('data-count', '75');
    if (small) await tab('Projects');
    for (const id of [22, 23, 24, 25]) await research(id);
    if (small) await tab('Production');
    await expect(page.locator('.workshop-sockets')).toBeVisible();
    await expect(page.locator('.workshop-gantry')).toHaveCount(0);
    await page.getByRole('button', { name: /^Buy MegaClipper / }).click();
    await expect(page.locator('.workshop-sockets')).toHaveCount(0);
    await expect(page.locator('.workshop-gantry')).toBeVisible();
    await expect(page.locator('.workshop-braces')).toBeVisible();
    await expect(page.locator('.workshop-counter').last()).toHaveAttribute('data-count', '1');
    expect((await shop.boundingBox())?.height).toBe(original?.height);
    await page.getByRole('button', { name: 'Save game', exact: true }).click();
    await page.reload();
    await expect(page.locator('.workshop-hydraulics')).toBeVisible();
    await expect(loader).toHaveAttribute('data-enabled', 'false');
    await expect(page.locator('.workshop-counter')).toHaveCount(2);
    await toggle.click();
    await expect(loader.locator('g')).toHaveAttribute('transform', arm!);
  });
}

test('reduced motion stops the machinery and leaves stock and finished clips live', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openShop(page, 800);
  await page.getByRole('button', { name: /^Buy AutoClipper / }).click();
  const reel = page.locator('.workshop-reel');
  const wire = page.locator('.workshop-wire');
  await expect(reel).toHaveAttribute('transform', 'rotate(0)');
  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    const actions = '/src/game/actions.ts';
    game.act((await import(actions)).clipClick, 1000);
  });
  await expect(wire).toHaveCount(0);
  await expect(page.locator('.workshop-winding')).toHaveCount(0);
  await expect(page.locator('.workshop-belt')).toBeVisible();
  await expect(reel).toHaveAttribute('transform', 'rotate(0)');
  await page.getByRole('button', { name: /^Buy wire / }).click();
  await expect(wire).toBeVisible();
  await expect(page.locator('.workshop-winding')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(reel).not.toHaveAttribute('transform', 'rotate(0)');
});
