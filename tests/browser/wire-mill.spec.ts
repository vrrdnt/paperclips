import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { openGame } from './openGame';
import type { GameState } from '../../src/game/state';

async function start(page: Page, width: number, changes: Partial<GameState> = {}) {
  await page.setViewportSize({ width, height: width < 768 ? 568 : 720 });
  const save = JSON.parse(readFileSync('dev-saves/06-phase3-space.json', 'utf8'));
  await page.addInitScript(state => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(state));
  }, {
    ...save, probeCount: 0, drifterCount: 0, activeArtifacts: [], availableMatter: 1e12, acquiredMatter: 0,
    harvesterLevel: 1, harvesterRate: 10, wireDroneLevel: 1, wireDroneRate: 8, droneBoost: 1,
    factoryLevel: 1, factoryRate: 10, factoryBoost: 1, powMod: 1, sliderPos: 100,
    wire: 0, nanoWire: 999999, wpps: 0, mps: 0, clips: 0, unusedClips: 0, clipRate: 0, prevClips: 0,
    ...changes,
  });
  await openGame(page);
  await expect(page.getByRole('heading', { name: 'Wire Production' })).toBeVisible();
}

async function change(page: Page, changes: Partial<GameState>, ticks = 0) {
  return page.evaluate(async ({ changes, ticks }) => {
    const runtime = '/src/game/runtime.ts', loop = '/src/game/loop.ts';
    const { game } = await import(runtime);
    const { tick } = await import(loop);
    Object.assign(game.state, changes);
    for (let i = 0; i < ticks; i++) tick(game.state);
    game.publish();
    const { clips, wire, mps, wpps } = game.state;
    return { clips, wire, mps, wpps };
  }, { changes, ticks });
}

for (const width of [320, 1280]) {
  test(`a press consuming every delivery stays active with zero stored wire at ${width}px`, async ({ page }) => {
    await start(page, width);
    const line = page.getByRole('group', { name: 'Projected rates at current settings' });
    const meter = line.getByRole('meter', { name: 'Factory wire demand met' });
    const stock = page.locator('.stat-row').filter({ has: page.getByText('Wire', { exact: true }) });
    await expect(stock.locator('.stat-value')).toHaveText('0');
    await expect(line.locator('dd')).toHaveText(['1K', '800', '80%']);
    await expect(meter).toHaveAttribute('aria-valuenow', '80');
    await expect(meter).toHaveAttribute('aria-valuetext', /Enough wire for 800 of 1K clips per second/);
    await expect(page.getByText(/Factories idle/)).toHaveCount(0);
    expect(await change(page, {}, 1000)).toEqual({ clips: 8000, wire: 0, mps: 1000, wpps: 800 });
    await expect(page.getByText(/Factories idle/)).toHaveCount(0);
    await change(page, { wire: 2 });
    await expect(meter).toHaveText('100%');
    await change(page, { wire: 1.999 });
    await expect(meter).toHaveText('>99.9%');
    await change(page, { factoryRate: 20000 });
    await expect(meter).toHaveText('<0.1%');
    await change(page, { wire: 0, acquiredMatter: 0, availableMatter: 0 });
    await expect(line.locator('dd')).toHaveText(['0', '0', '0%']);
    await expect(page.getByText(/Factories idle/)).toBeVisible();
    await expect(page.getByText(/no explored matter/)).toBeVisible();
  });
}

test('grid changes, swarm focus and assembly order update before the next tick', async ({ page }) => {
  await start(page, 390, { spaceFlag: 0, projectFlags: { 127: 1 }, farmLevel: 0, storedPower: 0,
    factoryPowerRate: 80, dronePowerRate: 10, farmRate: 100, swarmFlag: 1, momentum: 1 });
  const readings = page.locator('.wire-mill dd');
  const performance = page.locator('.stat-row').filter({ hasText: 'Factory/Drone performance' }).locator('.stat-value');
  await expect(readings).toHaveText(['0', '0', '—']);
  await expect(page.getByText('No power', { exact: true })).toBeVisible();
  await expect(performance).toHaveText('0%');
  await change(page, { storedPower: .0001 });
  await expect(performance).toHaveText('<1%');
  await expect(readings).toHaveText(['0.1', '0.08', '0%']);
  await change(page, { storedPower: .9999 });
  await expect(performance).toHaveText('>99%');
  await change(page, { storedPower: .25 });
  await expect(performance).toHaveText('25%');
  await expect(readings).toHaveText(['250', '200', '80%']);
  await change(page, { farmLevel: 1, storedPower: 0 });
  await expect(performance).toHaveText('100%');
  await expect(readings).toHaveText(['1K', '800.4', '80%']);
  await change(page, { momentum: 0 });
  await expect(readings).toHaveText(['1K', '800', '80%']);
  await page.locator('#section-tab-Computing').click();
  await page.getByRole('slider', { name: 'Swarm work vs think balance' }).press('End');
  await page.locator('#section-tab-Production').click();
  await expect(readings).toHaveText(['0', '0', '0%']);
  await expect(page.getByText(/toward Work to resume wire/)).toBeVisible();
  await change(page, { wire: 10 });
  await expect(readings).toHaveText(['0', '0', '100%']);
  await change(page, { factoryLevel: 0 });
  await expect(page.getByText('No factories', { exact: true })).toBeVisible();
  await change(page, { sliderPos: 100, wireDroneFlag: 0, factoryFlag: 0 });
  await expect(page.locator('.wire-mill')).toHaveCount(0);
  await expect(page.locator('.stat-row').filter({ hasText: 'Matter/sec' })).toContainText('1.0 thousand');
  await expect(page.getByText('Wire/sec', { exact: true })).toHaveCount(0);
});

test('the translated mill fits a small display, keeps its drawing and retires with the drones', async ({ page }) => {
  await start(page, 320);
  const mill = page.locator('.wire-mill');
  await page.getByRole('button', { name: 'More actions', exact: true }).click();
  await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption('amber');
  await page.keyboard.press('Escape');
  await page.evaluate(async () => {
    const locale = '/src/i18n/index.ts';
    (await import(locale)).setLocale('en-XA');
    await document.fonts.ready;
  });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'amber');
  await mill.locator('svg').evaluate(svg => svg.setAttribute('data-mount-witness', '1'));
  await change(page, { wireDroneRate: 1e35, harvesterRate: 1e35, availableMatter: 1e60, factoryRate: 1e37 });
  await expect(mill.locator('[data-mount-witness]')).toHaveCount(1);
  expect(await mill.evaluate(el => [el, ...el.querySelectorAll('dt, dd')].every(cell =>
    cell.scrollWidth <= cell.clientWidth && cell.scrollHeight <= cell.clientHeight))).toBe(true);
  await change(page, { dismantle: 2, wire: 77 });
  await expect(mill).toHaveCount(0);
  await expect(page.locator('.stat-row').filter({ hasText: '77' })).toBeVisible();
});
