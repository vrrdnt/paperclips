import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { GameState } from '../../src/game/state';
import { openGame } from './openGame';

async function load(page: Page, file: string, changes: Partial<GameState>) {
  const save = JSON.parse(readFileSync(`dev-saves/${file}.json`, 'utf8'));
  await page.addInitScript(state => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(state));
  }, { ...save, ...changes });
  await openGame(page);
  await expect(page.locator('main')).toBeVisible();
}

async function show(page: Page, section: string) {
  const tab = page.locator('#section-tab-' + section);
  if (await tab.isVisible()) await tab.click();
}

async function spend(page: Page, name: string | RegExp, label: string) {
  const group = page.getByRole('group', { name: label, exact: true });
  await page.getByRole('button', { name, exact: true }).focus();
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(group).toBeFocused();
  await expect(group).toBeInViewport({ ratio: 1 });
  await expect(group).toHaveCSS('outline-style', 'solid');
  return group;
}

for (const width of [390, 1280]) {
  test(`final purchases keep a named keyboard target at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 710 });
    await load(page, '02-phase1-strategy', {
      margin: .02, funds: 100, adCost: 100, trust: 37, bankroll: 210, yomi: 100,
    });
    await expect(await spend(page, 'Decrease price per clip', 'Price per clip')).toHaveAccessibleDescription('$0.01');
    await expect(await spend(page, 'Advertise ($100)', 'Marketing')).toHaveAccessibleDescription('Level 3');
    await show(page, 'Computing');
    await expect(await spend(page, 'Add processor', 'Computing')).toHaveAccessibleDescription(/Trust available.*0/);
    await show(page, 'Strategy');
    await spend(page, /^Run Tournament/, 'Strategy');
    await spend(page, 'Upgrade (100 yomi)', 'Engine level 2');
    const cash = await spend(page, 'Withdraw', 'Investments');
    await expect(cash).toHaveAccessibleDescription('Cash $0.00');
    await page.keyboard.press('Tab');
    const deposit = cash.getByRole('button', { name: 'Deposit All' });
    await expect(deposit).toBeFocused();
    await expect(cash).not.toHaveAttribute('tabindex');
    await expect(deposit).toContainText('$210.00');
    await deposit.press('Space');
    await expect(cash).toBeFocused();
    await expect(cash).toHaveAccessibleDescription('Cash $210.00');
    await spend(page, 'Withdraw', 'Investments');
    await show(page, 'Production');
    await spend(page, /^Buy AutoClipper/, 'AutoClippers');
    await expect(page.getByRole('button', { name: /^Buy AutoClipper/ })).toBeDisabled();
  });

  test(`a spent batch, repaired swarm and final trust point recover at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 710 : 570 });
    await load(page, '07-phase3-endgame', {
      swarmGifts: 350, disorgFlag: 1, boredomFlag: 1, unusedClips: 1e17, probeTrust: 41,
    });
    await show(page, 'Computing');
    const input = page.getByRole('textbox', { name: 'Batch allocation amount' });
    await input.fill('175');
    await spend(page, 'Processors', 'Batch allocation');
    await page.keyboard.press('Tab');
    await expect(input).toBeFocused();
    await input.fill('175');
    await expect(await spend(page, 'Memory', 'Computing')).toHaveAccessibleDescription(/Swarm gifts.*0/);
    await expect(input).toHaveCount(0);
    await expect(await spend(page, /^Synchronize/, 'Probe Swarm')).toHaveAccessibleDescription('Bored');
    await expect(await spend(page, /^Entertain/, 'Probe Swarm')).toHaveAccessibleDescription('Active');
    await show(page, 'Fleet');
    await spend(page, /^Launch Probe/, 'Launched');
    const speed = await spend(page, 'Increase Speed', 'Speed');
    await expect(speed).toHaveAccessibleDescription('6 assigned, 0 available');
    await page.keyboard.press('Tab');
    await expect(speed.getByRole('button', { name: 'Decrease Speed' })).toBeFocused();
    await expect(speed).not.toHaveAttribute('tabindex');
    await expect(speed.getByRole('button', { name: 'Increase Speed' })).toBeDisabled();
  });
}

test('the swarm still has a visible focus target after gifts shut down', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 320 });
  await load(page, '07-phase3-endgame', {
    dismantle: 2, endTimer2: 70, harvesterLevel: 0, wireDroneLevel: 0, boredomFlag: 1,
  });
  await show(page, 'Computing');
  const balance = await spend(page, /^Entertain/, 'Probe Swarm');
  await expect(balance.getByRole('meter')).toHaveCount(0);
  const slider = balance.getByRole('slider');
  await expect(slider).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Tab');
  await expect(slider).toBeFocused();
});

test.describe('touch actions', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 720 } });

  test('a tap never adds a focus stop after a transfer', async ({ page }) => {
    await load(page, '02-phase1-strategy', { funds: 30, bankroll: 10 });
    await show(page, 'Strategy');
    const row = page.getByRole('group', { name: 'Investments', exact: true });
    await row.getByRole('button', { name: 'Deposit All' }).tap();
    await expect(row).toHaveAccessibleDescription('Cash $40.00');
    await expect(row).not.toBeFocused();
    await expect(row).not.toHaveAttribute('tabindex');
    await row.getByRole('button', { name: 'Withdraw' }).tap();
    await expect(row).toHaveAccessibleDescription('Cash $0.00');
    await expect(row).not.toBeFocused();
  });
});
