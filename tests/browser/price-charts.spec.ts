import { openGame } from './openGame';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { A } from '../../src/game/artifacts';

async function load(page: Page, overrides = {}) {
  const save = { ...JSON.parse(readFileSync('dev-saves/03-phase1-late.json', 'utf8')), randomState: 7, ...overrides };
  await page.addInitScript(save => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(save));
  }, save);
  await openGame(page);
  await expect(page.locator('.price-controls')).toBeVisible();
}

async function sample(page: Page, readings: number[][]) {
  await page.evaluate(async readings => {
    const runtime = '/src/game/runtime.ts', store = '/src/store/useGameStore.ts';
    const { game } = await import(runtime);
    const { useGameStore } = await import(store);
    for (const [funds, wireCost, bankroll] of readings) {
      Object.assign(game.state, { funds, wireCost, bankroll });
      useGameStore.getState().publish(game.state, 'sample');
    }
  }, readings);
}

test('single, steady and moving charts describe measured prices without announcing every tick', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await load(page);
  const charts = page.locator('.sparkline');
  await expect(charts).toHaveCount(3);
  await expect(charts.first()).toHaveText(/first reading \$50,000.00/);
  await expect(charts.first().locator('span')).toHaveText('$50,000.00');
  await sample(page, [[50000, 25, 10000], [50000, 25, 10000]]);
  await expect(page.getByRole('img', { name: 'Wire cost held at $25.00 over 3 readings.' })).toBeVisible();
  await sample(page, [[50250, 20, 9500], [50170.75, 21, 9800]]);
  const descriptions = [
    'Funds over 5 readings. First $50,000.00, latest $50,170.75. Low $50,000.00, high $50,250.00.',
    'Wire cost over 5 readings. First $25.00, latest $21.00. Low $20.00, high $25.00.',
    'Portfolio over 5 readings. First $10,000.00, latest $9,800.00. Low $9,500.00, high $10,000.00.',
  ];
  for (const name of descriptions) await expect(page.getByRole('img', { name, exact: true })).toBeVisible();
  await expect(charts.nth(0)).toHaveClass(/is-up/);
  await expect(charts.nth(1)).toHaveClass(/is-up/);
  await expect(charts.nth(2)).toHaveClass(/is-down/);
  await expect(charts.nth(1).locator('span')).toHaveText(['$25', '$20']);
  await expect(charts.locator('[aria-live]')).toHaveCount(0);
});

test('nearby values in a large balance keep an exact range on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await load(page, { funds: 5241505024 });
  await sample(page, [[5241505027.95, 21, 12000]]);
  const chart = page.locator('.sparkline:visible').first();
  await expect(chart.locator('span')).toHaveText(['Range', '$3.95']);
  await expect(chart.getByRole('img')).toHaveAccessibleName(/Low \$5,241,505,024\.00, high \$5,241,505,027\.95\./);
  await sample(page, Array.from({ length: 80 }, (_, i) => [1e32 + i * 1e30, 20, 10000]));
  await expect(chart.locator('span')).toHaveText(['$1.79E32', '$1E32']);
  expect(await chart.locator('svg').evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(150);
  expect(await chart.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('the wire price, base comparison and portal odds describe the same order', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await load(page, {
    activeArtifacts: [A.UNSTABLE_WIRE_PORTAL], collectedArtifacts: [A.UNSTABLE_WIRE_PORTAL],
    wireCost: 23.50, wireBasePrice: 25, funds: 3.89, wire: 0,
  });
  const buy = page.getByRole('button', { name: 'Buy wire ($23.50)', exact: true });
  await expect(buy).toBeDisabled();
  await expect(buy).toHaveAccessibleDescription('50% chance wire is free. You need the full price to order.');
  await expect(page.getByRole('img', { name: 'Below the base price of $25.00' })).toBeVisible();
  await sample(page, [[23.49, 23.50, 100]]);
  await expect(buy).toBeDisabled();
  await sample(page, [[23.50, 23.50, 100]]);
  await expect(buy).toBeEnabled();
  await buy.click();
  await expect(page.getByRole('button', { name: 'Make Paperclip' })).toBeEnabled();
  await expect(page.getByRole('img', { name: 'Below the base price of $25.05' })).toBeVisible();
  await sample(page, [[0, 27, 100]]);
  await expect(page.getByRole('img', { name: 'Above the base price of $25.05' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buy wire ($27)' })).toBeDisabled();
});

test('a long balance and wire quote leave room for the translated labels', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(() => {
    localStorage.setItem('paperclips.locale', 'en-XA');
    localStorage.setItem('paperclips.theme', 'amber');
  });
  await load(page, { funds: 2.766320007698664e34, wireCost: 1e17 });
  await page.evaluate(() => document.fonts.ready);
  const labels = page.locator('.business-panel .stat-label');
  expect(await labels.count()).toBeGreaterThan(2);
  expect(await labels.evaluateAll(labels => labels.flatMap(label => {
    const range = document.createRange();
    range.selectNodeContents(label);
    const value = label.nextElementSibling!.getBoundingClientRect();
    return [...range.getClientRects()].some(rect => rect.right + 2 > value.left && rect.bottom > value.top)
      ? [label.textContent] : [];
  }))).toEqual([]);
});
