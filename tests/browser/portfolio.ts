import { openGame } from './openGame';
import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { Stock } from '../../src/game/state';
import { A } from '../../src/game/artifacts';

export function lot(symbol: string, amount: number, profit: number, ...priceHistory: number[]): Stock {
  const price = priceHistory[priceHistory.length - 1];
  const prevPrice = priceHistory[priceHistory.length - 2] ?? price;
  return { symbol, amount, profit, price, prevPrice, priceHistory, val: amount * price, age: 5 };
}

export const lots = [lot('AL', 710, 4260, 12, 8, 17, 12, 18), lot('DBCE', 200, -750, 12, 10, 9, 4), lot('AL', 1, 0, 314)];

export async function showPortfolio(page: Page, overrides = {}, locale = 'en', theme = 'phosphor') {
  const bonuses = [A.MARTINGALES_DEMON, A.MUNGERS_REGRET];
  const save = {
    ...JSON.parse(readFileSync('dev-saves/03-phase1-late.json', 'utf8')), randomState: 127,
    funds: 0.63, bankroll: 5412, ledger: 0, collectedArtifacts: bonuses, activeArtifacts: bonuses, stocks: lots,
    ...overrides,
  };
  await page.addInitScript(({ save, locale, theme }) => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(save));
    localStorage.setItem('paperclips.theme', theme);
    localStorage.setItem('paperclips.locale', locale);
  }, { save, locale, theme });
  await openGame(page);
  await expect(page.locator('.app-body')).toBeVisible();
  const strategy = page.locator('#section-tab-Strategy');
  if (await strategy.isVisible()) await strategy.click();
  await expect(page.locator('.investment-panel')).toBeVisible();
}
