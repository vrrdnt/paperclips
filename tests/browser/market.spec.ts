import { openGame } from './openGame';
import { expect, test, type Page } from '@playwright/test';
import { A } from '../../src/game/artifacts';
import { makeInitialState, type GameState } from '../../src/game/state';

async function load(page: Page, values: Partial<GameState>) {
  const state = { ...makeInitialState(7), ...values };
  await page.addInitScript(save => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', save);
  }, JSON.stringify(state));
  await openGame(page);
  await expect(page.locator('.order-receiver')).toBeVisible();
}

async function publish(page: Page, values: Partial<GameState>) {
  await page.evaluate(async values => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    Object.assign(game.state, values);
    game.publish();
  }, values);
}

test('price changes explain a stalled market and advertising updates the receiver immediately', async ({ page }) => {
  await load(page, { margin: .58, funds: 100 });
  const slider = page.getByRole('slider', { name: 'Price per clip' });
  const panel = page.locator('.marketing-panel');
  const needle = panel.locator('.order-needle');
  await expect(page.locator('.rev-tracker')).toHaveCount(0);
  await expect(panel.locator('.stat-value')).toHaveText(['1', '1.00×', '1.4%', '1']);
  await slider.press('ArrowRight');
  await expect(slider).toHaveAccessibleDescription(/No orders.*\$0.58 or less/);
  await expect(needle).toHaveAttribute('transform', 'rotate(-60)');
  await expect(panel.locator('.stat-value')).toHaveText(['1', '1.00×', '0%', '0']);
  await page.getByRole('button', { name: 'Advertise ($100)' }).click();
  await expect(slider).not.toHaveAccessibleDescription(/No orders/);
  await expect(panel.locator('.stat-value')).toHaveText(['2', '1.10×', '1.5%', '1']);
  await expect(page.getByRole('button', { name: 'Advertise ($200)' })).toBeDisabled();
  await publish(page, { demandBoost: 50, marketingEffectiveness: 15 });
  await expect(needle).toHaveAttribute('transform', 'rotate(60)');
  await expect(panel.locator('.stat-value').nth(1)).toHaveText('16.50×');
});

test('RevTracker previews committed prices and advertising without waiting for a tick', async ({ page }) => {
  await load(page, { margin: .10, funds: 100, unsoldClips: 10000, projectFlags: { 42: 1 }, incomeTracker: [4] });
  const tracker = page.getByRole('table', { name: 'RevTracker' });
  const estimate = tracker.locator('tbody td:last-child');
  const actual = tracker.locator('tbody td:first-of-type');
  await expect(estimate).toHaveText(['$0.56/s', '5.60/s']);
  await page.getByRole('button', { name: 'Increase price per clip' }).click();
  await expect(tracker.getByRole('columnheader', { name: 'Est. at $0.11' })).toBeVisible();
  await expect(estimate).toHaveText(['$0.48/s', '4.36/s']);
  await page.getByRole('slider', { name: 'Price per clip' }).press('End');
  await expect(estimate).toHaveText(['$0.00/s', '0.00/s']);
  await publish(page, { margin: .59 });
  await page.getByRole('button', { name: 'Advertise ($100)' }).click();
  await expect(estimate).toHaveText(['$0.09/s', '0.15/s']);
  await expect(actual).toHaveText(['$4.00/s', '—']);
});

test('RevTracker reports receipts and sales across price changes even while Production is hidden', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await load(page, {
    margin: .59, compFlag: 1, unsoldClips: 10000, projectFlags: { 42: 1 },
    incomeTracker: [0, 0], avgRev: 20, avgSales: 80,
  });
  const rates = page.locator('.rev-tracker tbody td:first-of-type');
  await expect(rates).toHaveText(['$0.00/s', '—']);
  await page.getByRole('tab', { name: 'Computing', exact: true }).click();
  await publish(page, { ticks: 100, clipsSold: 5, incomeTracker: [1] });
  await publish(page, { ticks: 200, clipsSold: 7, margin: .50, incomeTracker: [1, 1] });
  await expect(rates).toHaveText(['$0.00/s', '—']);
  await page.getByRole('tab', { name: 'Production', exact: true }).click();
  await expect(rates).toHaveText(['$1.00/s', '3.50/s']);
  await publish(page, { ticks: 1300, incomeTracker: [0, 0, .01] });
  await expect(rates).toHaveText(['<$0.01/s', '—']);
  await publish(page, { ticks: 1400, clipsSold: 7.004 });
  await expect(rates).toHaveText(['<$0.01/s', '<0.01/s']);
});

test('shop labels include machine bonuses, a sub-cent shortfall and the actual discounted ad price', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const artifacts = [A.MARKOVS_BLANKET, A.HEX_MEGA_LOYALTY, A.SATOSHIS_PYRAMID, A.WURTZITE_FANG, A.LONSDALEITE_CLAW];
  await load(page, {
    autoClipperFlag: 1, megaClipperFlag: 1, funds: 6.33, wire: 0, adCost: 125,
    clipmakerLevel: 3, megaClipperLevel: 2, clipperBoost: 1.25, megaClipperBoost: 1.5,
    clipperCost: 6.331, activeArtifacts: artifacts, collectedArtifacts: artifacts,
  });
  const ads = page.getByRole('button', { name: 'Advertise ($62.50)' });
  await expect(ads).toHaveAccessibleDescription('Marketing cost -50%');
  const auto = page.getByRole('button', { name: 'Buy AutoClipper ($6.33)' });
  const mega = page.getByRole('button', { name: /Buy MegaClipper/ });
  await expect(auto).toBeDisabled();
  await expect(auto).toHaveAccessibleDescription(/5% chance to receive \$4,000.*less than one cent/);
  await expect(mega).toHaveAccessibleDescription(/6% chance of 6 extra/);
  const machines = page.locator('.manufacturing-panel');
  await expect(machines.locator('.stat-value')).toHaveText(['3', '7.5/s', '22.5/s', '2', '4,500.0/s', '9,000.0/s']);
  await expect(machines).toContainText('Production paused');
  await expect(machines.locator('.clipper-line')).toHaveCount(2);
  await publish(page, { funds: 6.34, wire: 100 });
  await expect(auto).toBeEnabled();
  await expect(machines).not.toContainText('less than one cent');
  await expect(machines).not.toContainText('Production paused');
  await auto.click();
  await expect(machines.locator('.stat-value').first()).toHaveText('4');
  await expect(machines.locator('.stat-value').nth(2)).toHaveText('30.0/s');
});

test.describe('touch prices', () => {
  test.use({ hasTouch: true });
  test('RevTracker keeps the last committed estimate until a phone price is accepted', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await load(page, { margin: .25, unsoldClips: 10000, projectFlags: { 42: 1 } });
    const field = page.getByRole('textbox', { name: 'Price per clip value' });
    const estimate = page.locator('.rev-tracker tbody td:last-child');
    await field.fill('0.10');
    await expect(estimate).toHaveText(['$0.16/s', '0.64/s']);
    await field.press('Enter');
    await expect(estimate).toHaveText(['$0.56/s', '5.60/s']);
    await publish(page, { ticks: 100, clipsSold: 35, incomeTracker: [8] });
    await expect(estimate).toHaveText(['$0.56/s', '5.60/s']);
    await expect(page.locator('.rev-tracker tbody td:first-of-type')).toHaveText(['$8.00/s', '35.00/s']);
  });

  test('the committed price determines the warning and a draft keeps its own validation', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await load(page, { margin: .25 });
    const field = page.getByRole('textbox', { name: 'Price per clip value' });
    await field.fill('3.00');
    await expect(page.locator('#market-cutoff')).toBeEmpty();
    await field.press('Enter');
    await expect(field).toHaveAccessibleDescription(/Escape cancels.*\$0.58 or less/);
    await field.fill('oops');
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).not.toHaveAccessibleDescription(/No orders/);
    await field.press('Escape');
    await expect(field).toHaveValue('3.00');
    await field.fill('0,58');
    await field.press('Enter');
    await expect(page.locator('#market-cutoff')).toBeEmpty();
    await expect(page.locator('.marketing-panel .stat-value').last()).toHaveText('1');
  });
});
