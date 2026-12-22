import { openGame } from './openGame';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { Stock } from '../../src/game/state';
import { A } from '../../src/game/artifacts';

function lot(symbol: string, amount: number, profit: number, ...priceHistory: number[]): Stock {
  const price = priceHistory[priceHistory.length - 1];
  const prevPrice = priceHistory[priceHistory.length - 2] ?? price;
  return { symbol, amount, profit, price, prevPrice, priceHistory, val: amount * price, age: 5 };
}

const lots = [lot('AL', 710, 4260, 12, 8, 17, 12, 18), lot('DBCE', 200, -750, 12, 10, 9, 4), lot('AL', 1, 0, 314)];

async function showPortfolio(page: Page, overrides = {}, locale = 'en') {
  const bonuses = [A.MARTINGALES_DEMON, A.MUNGERS_REGRET];
  const save = {
    ...JSON.parse(readFileSync('dev-saves/03-phase1-late.json', 'utf8')), randomState: 127,
    funds: 0.63, bankroll: 5412, ledger: 0, collectedArtifacts: bonuses, activeArtifacts: bonuses, stocks: lots,
    ...overrides,
  };
  await page.addInitScript(({ save, locale }) => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(save));
    localStorage.setItem('paperclips.theme', 'phosphor');
    localStorage.setItem('paperclips.locale', locale);
  }, { save, locale });
  await openGame(page);
  await expect(page.locator('.app-body')).toBeVisible();
  const strategy = page.locator('#section-tab-Strategy');
  if (await strategy.isVisible()) await strategy.click();
  await expect(page.locator('.investment-panel')).toBeVisible();
}

test('repeated tickers stay distinct through sales and price changes', async ({ page }) => {
  const warnings: string[] = [];
  page.on('console', entry => { if (/same key/i.test(entry.text())) warnings.push(entry.text()); });
  await showPortfolio(page);
  const table = page.getByRole('table', { name: 'Stock holdings' });
  const rows = table.locator('tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(table.getByRole('rowheader', { name: /^AL/ })).toHaveCount(2);
  await expect(rows.first().getByRole('cell', { name: '$18.00, up from $12.00' })).toBeVisible();
  await expect(rows.nth(1).getByRole('cell', { name: '$4.00, down from $9.00' })).toBeVisible();
  await expect(rows.last().getByRole('cell', { name: '$314.00, unchanged' })).toBeVisible();
  await expect(rows.last()).toContainText('1 share');
  await expect(rows.last()).not.toContainText('+$0.00');
  const trace = rows.last().locator('polyline');
  await expect(trace).toHaveAttribute('points', '3,9 89,9');
  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    const sold = game.state.stocks.shift();
    game.state.bankroll += sold.val;
    Object.assign(game.state.stocks[1], { price: 319, prevPrice: 314, profit: 5, val: 319, priceHistory: [314, 319] });
    game.publish();
  });
  await expect(rows).toHaveCount(2);
  await expect(table.getByRole('rowheader', { name: /^AL/ })).toHaveCount(1);
  await expect(table).not.toContainText('4,260');
  await expect(rows.last()).toContainText('+$5.00');
  await expect(trace).not.toHaveAttribute('points', '3,9 89,9');
  await expect(page.locator('.investment-panel .stat-value-lg')).toHaveText('$19,311.00');
  expect(warnings).toEqual([]);
});

test('transfer buttons quote the exact credit, keep cents below $1 and save only cash transfers', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await showPortfolio(page, { bankroll: 0 });
  const deposit = page.getByRole('button', { name: 'Deposit All', exact: true });
  const withdraw = page.getByRole('button', { name: 'Withdraw', exact: true });
  await expect(deposit).toBeDisabled();
  await expect(withdraw).toBeDisabled();
  const risk = page.getByRole('combobox', { name: 'Risk', exact: true });
  await risk.selectOption('hi');
  await expect(risk).toHaveValue('hi');
  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    game.state.funds += 12.30;
    game.publish();
  });
  await expect(deposit).toHaveAccessibleDescription('×2 $24.00 Deposits discard cents. Withdraw cash only.');
  await deposit.click();
  await expect(deposit).toBeDisabled();
  await expect(deposit).not.toContainText('×2');
  await expect(withdraw).toHaveAccessibleDescription('×2 $48.00 Deposits discard cents. Withdraw cash only.');
  await withdraw.click();
  await expect(withdraw).toBeDisabled();
  await expect(deposit).toContainText('$48.00');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!));
  expect(saved.state).toMatchObject({
    investRisk: 'hi', bankroll: 0, funds: 48, ledger: 36,
    usedRunArtifactTriggers: [A.MARTINGALES_DEMON, A.MUNGERS_REGRET], stocks: lots,
  });
});

for (const locale of ['en', 'en-XA']) {
  test(`large holdings keep readable amounts without clipping at 320px in ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await showPortfolio(page, {
      funds: 270065.99, bankroll: 825083279902.25,
      stocks: [lot('HOLD', 1e6, 316e6, 1235, 1551), lot('LOOOOONG', 1e6, -3501e6, 18389, 14888)],
    }, locale);
    await page.evaluate(() => document.fonts.ready);
    const panel = page.locator('.investment-panel');
    await expect(panel.locator('tbody tr').first().locator('td').last()).toHaveAccessibleName(/\$1,551,000,000\.00/);
    await expect(panel.locator('tbody tr').last()).toContainText('−$3.5B');
    await expect(panel.locator('.investment-transfers button').last()).toHaveAccessibleDescription(/\$1,650,166,559,804\.50/);
    for (const density of ['auto', 'compact', 'comfortable']) {
      await page.evaluate(async density => {
        const path = '/src/browser/density.ts';
        (await import(path)).setDensity(density);
      }, density);
      expect(await panel.evaluate(el => [el, ...el.querySelectorAll('td, th, .btn, .stat-row')].filter(
        cell => cell.scrollWidth > cell.clientWidth + 1,
      ).map(cell => cell.textContent))).toEqual([]);
    }
  });
}
