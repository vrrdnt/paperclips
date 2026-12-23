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
    const reel = page.locator('.workshop-reel');
    const angle = await reel.getAttribute('transform');
    await buy.click();
    await expect(motor).toBeVisible();
    await expect(reel).toHaveAttribute('transform', angle!);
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
    await expect(shop.locator('.workshop-single')).toBeVisible();
    await expect(shop.locator('.workshop-rollers')).toHaveCount(0);
    await page.getByRole('button', { name: /^Buy MegaClipper / }).click();
    await expect(page.locator('.workshop-sockets')).toHaveCount(0);
    await expect(shop.locator('.workshop-single, .workshop-crank, .workshop-motor')).toHaveCount(0);
    await expect(shop.locator('.workshop-rollers > g')).toHaveCount(2);
    await expect(shop.locator('.workshop-ram')).toHaveCount(2);
    await expect(shop.locator('.workshop-belt .finished-clip')).toHaveCount(6);
    await expect(page.locator('.workshop-gantry')).toBeVisible();
    await expect(page.locator('.workshop-braces')).toBeVisible();
    await expect(page.locator('.workshop-counter').last()).toHaveAttribute('data-count', '1');
    expect((await shop.boundingBox())?.height).toBe(original?.height);
    await page.getByRole('button', { name: 'Save game', exact: true }).click();
    await page.reload();
    await expect(page.locator('.workshop-hydraulics')).toBeVisible();
    await expect(shop.locator('.workshop-ram')).toHaveCount(2);
    await expect(shop.locator('.workshop-single')).toHaveCount(0);
    await expect(shop.locator('.workshop-counter').last()).toHaveAttribute('data-count', '1');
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

test('below the viewport the drawing rests until the current stock is visible again', async ({ page }) => {
  await openShop(page, 320);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole('button', { name: /^Buy AutoClipper / }).click();
  const shop = page.locator('.workshop');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(shop).not.toBeInViewport();
  expect((await shop.boundingBox())!.y).toBeGreaterThan(568 + 80);
  const reel = page.locator('.workshop-reel');
  const winding = page.locator('.workshop-winding > ellipse[rx="61"]');
  const before = await reel.getAttribute('transform');
  await expect(winding).toHaveCount(20);
  const result = await shop.evaluate(async el => {
    // Let the intersection notification commit before advancing the game.
    await new Promise<void>((resolve, reject) => {
      const observer = new IntersectionObserver(([entry]) => {
        observer.disconnect();
        if (entry.isIntersecting) return reject(new Error('Machine is still in view'));
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }, { rootMargin: '80px 0px' });
      observer.observe(el);
    });
    const path = '/src/game/runtime.ts', actions = '/src/game/actions.ts';
    const { game } = await import(path);
    const { clipClick } = await import(actions);
    let changes = 0;
    const observer = new MutationObserver(records => { changes += records.length; });
    observer.observe(el, { subtree: true, childList: true, attributes: true });
    for (let i = 0; i < 20; i++) {
      game.act(clipClick, 25);
      await Promise.resolve();
    }
    await new Promise(requestAnimationFrame);
    observer.disconnect();
    return { changes, wire: game.state.wire, clips: game.state.clips };
  });
  expect(result).toEqual({ changes: 0, wire: 500, clips: 520 });
  await expect(reel).toHaveAttribute('transform', before!);
  await shop.scrollIntoViewIfNeeded();
  await expect(winding).toHaveCount(10);
  await expect(reel).not.toHaveAttribute('transform', before!);
});
