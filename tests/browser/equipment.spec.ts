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

for (const width of [320, 1280]) {
  test(`buying the last affordable unit and disassembling keep keyboard focus at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 568 });
    await load(page, 1e25);
    for (const [kind, item, single] of [
      ['factory', 'Factories', 'factory'], ['harvester', 'Harvester Drones', 'harvester drone'],
      ['wireDrone', 'Wire Drones', 'wire drone'], ['farm', 'Solar farms', 'solar farm'], ['battery', 'Batteries', 'battery'],
    ]) {
      const group = page.getByRole('group', { name: item, exact: true });
      const build = group.getByRole('button', { name: 'Build ' + single, exact: true });
      await page.evaluate(async kind => {
        const path = '/src/game/runtime.ts';
        const { game } = await import(path);
        game.state.unusedClips = game.state[kind + 'Cost'];
        game.publish();
      }, kind);
      await build.press('Space');
      await expect(build).toBeDisabled();
      await expect(group).toBeFocused();
      const dismantle = group.getByRole('button', { name: 'Disassemble All ' + item });
      await page.keyboard.press('Tab');
      await expect(dismantle).toBeFocused();
      await page.keyboard.down('Enter');
      await page.keyboard.down('Enter');
      await page.keyboard.up('Enter');
      await expect(group).toBeFocused();
      await expect(group).toHaveAccessibleDescription('0 built');
      await expect(dismantle).toHaveCount(0);
      await expect(build).toBeEnabled();
      await page.keyboard.press('Tab');
      await expect(build).toBeFocused();
      await expect(group).not.toHaveAttribute('tabindex');
    }
  });
}

test.describe('touch equipment controls', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 568 } });

  test('show the batch price and separate the refund and charge warning from the destructive tap target', async ({ page }) => {
    await load(page, 11_595_000_000);
    const group = page.getByRole('group', { name: 'Batteries', exact: true });
    const ten = group.getByRole('button', { name: 'Build ×10 Batteries' });
    await expect(ten.locator('.equipment-price')).toHaveText('11.6B');
    await ten.tap();
    await expect(ten).toBeDisabled();
    await expect(group).not.toBeFocused();
    const refund = group.locator('.equipment-refund');
    const dismantle = group.getByRole('button', { name: 'Disassemble All Batteries' });
    await expect(refund).toHaveText('+11.6B clips');
    await page.evaluate(async () => {
      const path = '/src/game/runtime.ts';
      const { game } = await import(path);
      game.state.storedPower = 5000;
      game.publish();
    });
    await expect(refund.getByText('Clears charge')).toBeVisible();
    await expect(dismantle).toHaveAccessibleDescription('Recover 11.6 billion clips and discard stored energy');
    await refund.tap();
    await expect(group).toHaveAccessibleDescription('10 built');
    await dismantle.tap();
    await expect(group).toHaveAccessibleDescription('0 built');
    await expect(group).not.toBeFocused();
    await expect(ten).toBeEnabled();
    expect(await page.evaluate(async () => {
      const path = '/src/game/runtime.ts';
      const { storedPower, unusedClips } = (await import(path)).game.state;
      return { storedPower, unusedClips };
    })).toEqual({ storedPower: 0, unusedClips: 11_595_000_000 });
  });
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
