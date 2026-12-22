import { openGame } from './openGame';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { A } from '../../src/game/artifacts';

async function load(page: Page, unusedClips: number) {
  const save = JSON.parse(readFileSync('dev-saves/05-phase2-swarm.json', 'utf8'));
  await page.addInitScript(state => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(state));
  }, {
    ...save, unusedClips,
    farmLevel: 0, farmCost: 10_000_000, farmBill: 0,
    batteryLevel: 0, batteryCost: 1_000_000, batteryBill: 0, storedPower: 0,
  });
  await openGame(page);
  await expect(page.getByRole('button', { name: 'Save game', exact: true })).toBeVisible();
}

for (const [item, budget, cost] of [
  ['Solar farms', 190_850_000_000, '190.8 billion'],
  ['Batteries', 11_595_000_000, '11.6 billion'],
] as const) {
  test(`the first ten ${item} use the discounted starting price`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await load(page, budget);
    const row = page.locator('.stat-row').filter({ hasText: item });
    const controls = row.locator('+ .drone-build-controls');
    const ten = controls.getByRole('button').nth(1);
    await expect(ten).toBeEnabled();
    await expect(ten).toHaveAccessibleName(`Build ×10 ${item}`);
    await expect(ten).toHaveAccessibleDescription(`${cost} clips`);
    await ten.click();
    await expect(row.locator('.stat-value')).toHaveText('10');
    await expect(ten).toBeDisabled();
    await controls.getByRole('button', { name: `Disassemble All ${item}` }).click();
    await expect(row.locator('.stat-value')).toHaveText('0');
    await expect(ten).toBeEnabled();
    const clips = await page.evaluate(async () => {
      const path = '/src/game/runtime.ts';
      return (await import(path)).game.state.unusedClips;
    });
    expect(clips).toBeCloseTo(budget, 2);
  });
}

test('every equipment control names its target and gives its cost or refund', async ({ page }) => {
  await load(page, 1e25);
  for (const [name, single] of [
    ['Harvester Drones', 'harvester drone'], ['Wire Drones', 'wire drone'],
    ['Solar farms', 'solar farm'], ['Batteries', 'battery'],
  ]) {
    const group = page.getByRole('group', { name, exact: true });
    const build = group.getByRole('button', { name: `Build ${single}`, exact: true });
    await expect(build).toHaveAccessibleDescription(/ clips$/);
    await build.click();
    for (const qty of [10, 100, 1000]) {
      const button = group.getByRole('button', { name: `Build ×${qty} ${name}`, exact: true });
      await expect(button).toBeEnabled();
      await expect(button).toHaveAccessibleDescription(/ clips$/);
    }
    await expect(group.getByRole('button', { name: `Disassemble All ${name}` })).toHaveAccessibleDescription(/clips/);
  }
});

test('the power diagram reports the signed grid balance and real storage limits', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await load(page, 1e25);
  const grid = page.locator('.power-grid');
  async function reading(label: string, net: string) {
    await expect(grid.locator('.stat-label')).toHaveText(label);
    await expect(grid.locator('.stat-value')).toHaveText(net);
    expect(await grid.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  async function update(state: Record<string, unknown>) {
    await page.evaluate(async state => {
      const path = '/src/game/runtime.ts';
      const { game } = await import(path);
      Object.assign(game.state, state);
      game.publish();
    }, state);
  }
  await reading('Power shortfall', '-1,200 MW');
  await page.getByRole('button', { name: 'Build ×10 Solar farms' }).click();
  await reading('Power shortfall', '-700 MW');
  await update({ batteryLevel: 1, storedPower: .01 });
  await reading('Drawing from batteries', '-700 MW');
  await update({ farmLevel: 24 });
  await reading('Grid balanced', '0 MW');
  await update({ farmLevel: 25, storedPower: 9999.99 });
  await reading('Charging batteries', '+50 MW');
  await update({ storedPower: 10_000 });
  await reading('Grid surplus', '+50 MW');
  await update({ activeArtifacts: [A.OSCILLONS_ANTI_SUN] });
  await reading('Grid surplus', '+6,300 MW');
  await update({ farmLevel: 0, factoryLevel: 0, harvesterLevel: 0, wireDroneLevel: 0 });
  await reading('Grid idle', '0 MW');
  await update({ spaceFlag: 1 });
  await expect(grid).toHaveCount(0);
});
