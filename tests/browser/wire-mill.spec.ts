import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { openGame } from './openGame';
import { startClock } from './startClock';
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

const ground: Partial<GameState> = {
  spaceFlag: 0, projectFlags: { 127: 1 }, farmLevel: 1, farmRate: 100, storedPower: 0,
  factoryPowerRate: 80, dronePowerRate: 10, momentum: 0, swarmFlag: 1, ticks: 96320,
};

test('the drawing routes stored matter and wire independently of idle or missing equipment', async ({ page }) => {
  await start(page, 390, ground);
  const diagram = page.locator('.wire-open .drone-line');
  const states = async (h: string, w: string, f: string) => {
    await expect(diagram).toHaveAttribute('data-harvest', h);
    await expect(diagram).toHaveAttribute('data-winding', w);
    await expect(diagram).toHaveAttribute('data-press', f);
  };
  await states('working', 'working', 'working');
  await expect(diagram).toHaveAttribute('data-line', 'surface');
  await expect(diagram.locator('[data-frame]')).toHaveCount(2);
  await expect(diagram).toHaveAccessibleName(/Harvesters pass matter to the wire drones/);
  await expect(diagram.locator('[data-reserve]')).toHaveCount(0);
  await expect(diagram.locator('[data-cargo="matter"]')).toHaveAttribute('transform', 'translate(115 56) scale(1)');
  await expect(diagram.locator('[data-cargo="wire"]')).toHaveCount(1);
  await expect(diagram.locator('[data-cargo="clip"]')).toHaveCount(1);
  await change(page, { availableMatter: 0, acquiredMatter: 3 });
  await states('idle', 'working', 'working');
  await expect(diagram).toHaveAccessibleName(/wire drones collect stored matter/);
  await expect(diagram.locator('[data-cargo="matter"]')).toHaveAttribute('transform', 'translate(115 83) scale(1)');
  await expect(diagram.locator('[data-reserve="matter"]')).toHaveCount(1);
  await expect(page.locator('.wire-mill dd')).toHaveText(['0', '300', '30%']);

  await change(page, { sliderPos: 200, wire: 7 });
  await states('idle', 'idle', 'working');
  await expect(diagram).toHaveAccessibleName(/make clips from stored wire/);
  await expect(diagram.locator('[data-cargo]')).toHaveCount(1);
  await expect(diagram.locator('[data-cargo="clip"]')).toHaveCount(1);
  await expect(diagram.locator('[data-reserve="wire"]')).toHaveCount(1);
  await expect(diagram.locator('[data-docked]')).toHaveCount(1);
  await change(page, { farmLevel: 0 });
  await states('idle', 'idle', 'idle');
  await expect(diagram.locator('[data-craft]')).toHaveCount(2);
  await expect(diagram.locator('[data-cargo]')).toHaveCount(0);
  await expect(diagram.locator('[data-reserve]')).toHaveCount(2);

  await change(page, { farmLevel: 1, sliderPos: 100, factoryLevel: 0, wire: 0, availableMatter: 40 });
  await states('working', 'working', 'absent');
  await expect(diagram).toHaveAccessibleName(/finished reels go into storage/);
  await expect(diagram.locator('[data-punch]')).toHaveCount(0);
  await change(page, { wireDroneLevel: 0, wireDroneFlag: 0, factoryFlag: 0 });
  await states('working', 'absent', 'absent');
  await expect(diagram).toHaveAccessibleName(/Harvesters deposit matter in the reserve/);
  await expect(diagram.locator('[data-craft="wire"]')).toHaveCount(0);
  await expect(diagram.locator('[data-cargo="wire"]')).toHaveCount(0);
});

test('a factory can be short of wire, supplied directly, or draw from the reserve', async ({ page }) => {
  await start(page, 390, { ...ground, clipRate: 5678 });
  await expect(page.locator('.clip-maker .stat-row').filter({ hasText: 'Clips/sec' }).locator('.stat-value'))
    .toHaveText('5.7 thousand');
  await page.locator('.wire-open').click();
  const dialog = page.getByRole('dialog', { name: 'Wire Production' });
  const meter = dialog.getByRole('meter', { name: 'Factory wire demand met' });
  const supply = dialog.locator('.factory-supply');
  const clipRate = dialog.locator('.stat-row').filter({ hasText: 'Clips pressed/sec' });
  await expect(dialog.getByRole('heading', { name: 'Projected rates at current settings' })).toBeVisible();
  await expect(clipRate.locator('dd')).toHaveText('800');
  await expect(meter).toHaveText('80%');
  await expect(meter).toHaveAttribute('aria-valuetext', /Enough wire for 800 of 1K clips per second/);
  await expect(supply).toContainText('200 more wire/sec');
  await change(page, { wire: 2 });
  await expect(meter).toHaveText('100%');
  await expect(supply).toContainText('Stored wire supplies 200 wire/sec.');
  await change(page, { wire: 0, wireDroneRate: 10 });
  await expect(meter).toHaveText('100%');
  await expect(supply).toContainText('every delivery as it arrives');
  await change(page, { factoryRate: 8 });
  await expect(supply).toContainText('Extra wire goes into storage.');
  await change(page, { sliderPos: 200, wire: .5 });
  await expect(meter).toHaveText('0%');
  await expect(supply).toContainText('at least 1 wire');
  await change(page, { farmLevel: 0 });
  await expect(meter).toHaveCount(0);
  await expect(supply).toContainText('No power');
  await change(page, { farmLevel: 1, factoryLevel: 0 });
  await expect(meter).toHaveCount(0);
  await expect(supply).toContainText('No factories');
});

async function saveText(page: Page) {
  return page.evaluate(async () => {
    const runtime = '/src/game/runtime.ts';
    return (await import(runtime)).game.export();
  });
}

for (const width of [320, 1280]) {
  test(`production close-ups track live rates and never change a save at ${width}px`, async ({ page }) => {
    await start(page, width, ground);
    const original = await saveText(page);
    const open = page.getByRole('button', { name: 'Inspect wire production' });
    await open.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Wire Production' });
    await expect(dialog.locator('dd')).toHaveText(['1K', '800', '800', '+200', '0']);
    for (const [view, text] of [
      ['Pass', /pass matter/], ['Wind', /rollers/], ['Load', /feed wire/], ['Press', /bends the wire/], ['Live', /wire drones/],
    ] as const) {
      const step = dialog.getByRole('button', { name: view, exact: true });
      await step.click();
      await expect(step).toHaveAttribute('aria-pressed', 'true');
      await expect(dialog.getByRole('status')).toHaveText(text);
      await expect(dialog.getByRole('img')).toHaveAccessibleName(text);
      expect(await dialog.evaluate(el => [el, ...el.querySelectorAll('.machine-interior, .machine-views')]
        .every(part => part.scrollWidth <= part.clientWidth))).toBe(true);
    }
    expect(await saveText(page)).toBe(original);
    await change(page, { sliderPos: 200, wire: 7 });
    await expect(dialog.locator('dd')).toHaveText(['0', '0', '700', '0', '−700']);
    await expect(dialog.getByRole('status')).toHaveText(/make clips from stored wire/);
    await dialog.getByRole('button', { name: 'Wind', exact: true }).click();
    await expect(dialog.getByRole('status')).toHaveText('No wire is being drawn.');
    await expect(dialog.locator('[data-cargo="wire"]')).toHaveCount(0);
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(open).toBeFocused();
    await open.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(open).toBeFocused();
  });
}

test('a wire probe docks in orbit, then holds the handoff pose under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await start(page, 390, { ticks: 96320 });
  const view = page.locator('.wire-open .drone-line');
  await view.scrollIntoViewIfNeeded();
  await expect(view).toHaveAttribute('data-line', 'orbit');
  await expect(view.locator('[data-frame]')).toHaveCount(0);
  await expect(view).toHaveAccessibleName(/pass matter to the wire probes.*orbital factory/);
  await change(page, { ticks: 96682 });
  await expect(view.locator('[data-docked]')).toHaveCount(0);
  await expect(view.locator('[data-cargo="wire"]')).toHaveCount(1);
  await change(page, { ticks: 96824 });
  await expect(view.locator('[data-docked]')).toHaveCount(1);
  await expect(view.locator('[data-cargo="wire"]')).toHaveCount(0);
  await expect(view.locator('[data-punch]')).toHaveAttribute('transform', 'translate(0 18)');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const ore = view.locator('[data-cargo="matter"]');
  await expect(ore).toHaveAttribute('transform', 'translate(115 56) scale(1)');
  await change(page, { ticks: 97000, harvesterRate: 4 });
  await expect(page.locator('.wire-mill dd')).toHaveText(['400', '400', '40%']);
  await expect(ore).toHaveAttribute('transform', 'translate(115 56) scale(1)');
});

test('the orbital line has its own production steps and uses reserves without an active harvester', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, 320);
  const original = await saveText(page);
  await page.locator('.wire-open').click();
  const dialog = page.locator('.wire-inspection');
  const figure = dialog.getByRole('img');
  for (const [step, description] of [
    ['Pass', /wire probes/], ['Wind', /central die/], ['Load', /factory port/],
    ['Press', /outer collar/], ['Live', /orbital factory/],
  ] as const) {
    await dialog.getByRole('button', { name: step, exact: true }).click();
    await expect(figure).toHaveAccessibleName(description);
    await expect(dialog.getByRole('status')).toHaveText(description);
    await expect(figure).toHaveAttribute('data-line', 'orbit');
    await expect(figure).toBeInViewport({ ratio: .99 });
  }
  expect(await saveText(page)).toBe(original);
  await change(page, { harvesterLevel: 0, acquiredMatter: 25 });
  await expect(figure).toHaveAccessibleName(/wire probes collect stored matter/);
  await expect(figure.locator('[data-reserve="matter"]')).toHaveCount(1);
  await expect(figure.locator('[data-craft="harvester"]')).toHaveCount(0);
  await change(page, { wireDroneLevel: 0, wire: 25 });
  await expect(figure).toHaveAccessibleName(/make clips from stored wire/);
  await expect(figure.locator('[data-reserve="wire"]')).toHaveCount(1);
  await expect(figure.locator('[data-cargo="clip"]')).toHaveCount(1);
  await change(page, { factoryLevel: 0, wire: 0, acquiredMatter: 0 });
  await expect(figure.locator('[data-cargo], [data-punch], [data-docked], [data-reserve]')).toHaveCount(0);
});

test('a compact line skips excess frames and only the active view animates', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const epoch = new Date('2026-09-13T00:00:00Z');
  await startClock(page, epoch);
  await page.addInitScript(save => localStorage.setItem('upc_v2', save),
    readFileSync('dev-saves/05-phase2-swarm.json', 'utf8'));
  await openGame(page);
  const line = page.locator('.wire-open .drone-line');
  await line.scrollIntoViewIfNeeded();
  await page.clock.runFor(320);

  async function paints(selector: string) {
    await page.locator(selector).evaluate(svg => {
      let count = 0;
      new MutationObserver(() => svg.setAttribute('data-frames', String(++count)))
        .observe(svg, { attributes: true, subtree: true, attributeFilter: ['transform'] });
    });
    return async () => Number(await page.locator(selector).getAttribute('data-frames'));
  }
  const main = await paints('.wire-open .drone-line');
  await page.clock.runFor(960);
  expect(await main()).toBeGreaterThan(0);
  // The test clock has 60 available frames in 960 ms. Allow an extra
  // final frame for each 100 ms sample that lands between frames.
  expect(await main()).toBeLessThanOrEqual(40);

  await page.locator('.wire-open').click();
  const dialog = page.locator('.wire-inspection');
  const detail = await paints('.wire-view .drone-line');
  await page.clock.runFor(240);
  const parked = await main();
  await page.clock.runFor(960);
  expect(await main()).toBe(parked);
  expect(await detail()).toBeGreaterThan(0);
  await dialog.getByRole('button', { name: 'Wind', exact: true }).click();
  await page.clock.runFor(240);
  const fixed = await detail();
  await page.clock.runFor(960);
  expect(await detail()).toBe(fixed);
  expect(await main()).toBe(parked);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('tab', { name: 'Computing', exact: true }).click();
  await page.clock.runFor(240);
  const hidden = await main();
  await page.clock.runFor(960);
  expect(await main()).toBe(hidden);
  await page.getByRole('tab', { name: 'Production', exact: true }).click();
  await line.scrollIntoViewIfNeeded();
  await page.clock.runFor(960);
  expect(await main()).toBeGreaterThan(hidden);
});

test.describe('the drone line on a phone', () => {
  test.use({ deviceScaleFactor: 2, hasTouch: true, reducedMotion: 'reduce' });

  test('the last digit and percent sign stay clear of the scrollbar between steps', async ({ page }) => {
    await start(page, 320, JSON.parse(readFileSync('dev-saves/05-phase2-swarm.json', 'utf8')));
    await page.locator('.wire-open').tap();
    const dialog = page.locator('.wire-inspection');
    const interior = dialog.locator('.machine-interior');
    for (const [width, height] of [[360, 740], [390, 844], [700, 320]]) {
      await page.setViewportSize({ width, height });
      for (const step of ['Live', 'Wind', 'Press']) {
        await dialog.getByRole('button', { name: step, exact: true }).tap();
        await expect.poll(() => interior.evaluate(el => {
          const right = el.getBoundingClientRect().left + el.clientWidth;
          const labels = el.querySelectorAll('dd, [role="meter"]');
          return el.scrollWidth === el.clientWidth && labels.length === 6 &&
            [...labels].every(label => label.getBoundingClientRect().right <= right + .5);
        })).toBe(true);
      }
    }
  });

  test('changing a step brings the drawing back after scrolling down to the rates', async ({ page }) => {
    await start(page, 375, ground);
    await page.setViewportSize({ width: 375, height: 440 });
    await page.locator('.wire-open').tap();
    const dialog = page.locator('.wire-inspection');
    const interior = dialog.locator('.machine-interior');
    for (const step of ['Load', 'Wind', 'Press', 'Pass', 'Live']) {
      await interior.evaluate(el => el.scrollTop = el.scrollHeight);
      expect(await interior.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
      await dialog.getByRole('button', { name: step, exact: true }).tap();
      await expect(dialog.getByRole('region', { name: step, exact: true })).toBeVisible();
      await expect.poll(() => interior.evaluate(el => el.scrollTop)).toBe(0);
      await expect(dialog.getByRole('img')).toBeInViewport({ ratio: .99 });
    }
  });

  test('a touch close-up stays on its factory line through rotation', async ({ page }) => {
    await start(page, 390, JSON.parse(readFileSync('dev-saves/05-phase2-swarm.json', 'utf8')));
    await page.getByRole('tab', { name: 'Computing' }).tap();
    await page.setViewportSize({ width: 844, height: 390 });
    const open = page.locator('.wire-open');
    await open.tap();
    const dialog = page.getByRole('dialog', { name: 'Wire Production' });
    const wind = dialog.getByRole('button', { name: 'Wind', exact: true });
    await wind.tap();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.section-tabs [aria-selected=true]')).toHaveText('Production');
    await expect(dialog).toBeInViewport({ ratio: .99 });
    await expect(wind).toHaveAttribute('aria-pressed', 'true');
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(open).toBeFocused();
    await expect(open).toBeInViewport({ ratio: .99 });
  });

  for (const line of ['drone', 'orbital']) {
    test(`${line} line shows pass, wind, load and press at the handoff points`, async ({ page }) => {
      const state = line === 'drone' ? JSON.parse(readFileSync('dev-saves/05-phase2-swarm.json', 'utf8')) : {};
      await start(page, 390, state);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('.wire-mill')).toHaveScreenshot(`${line}-line.png`, { scale: 'device' });
      await page.locator('.wire-open').tap();
      const dialog = page.locator('.wire-inspection');
      for (const view of ['Pass', 'Wind', 'Load', 'Press']) {
        await dialog.getByRole('button', { name: view, exact: true }).tap();
        await expect(dialog.locator('.drone-line')).toHaveScreenshot(`${line}-${view.toLowerCase()}.png`, { scale: 'device' });
      }
    });
  }
});
