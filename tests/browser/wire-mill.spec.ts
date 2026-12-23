import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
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
  const rock = diagram.locator('[data-cargo="matter"]');
  await expect(rock).toHaveAttribute('data-taking', 'false');
  const pickup = await rock.evaluate((g: SVGGElement) => {
    const { e, f } = g.transform.baseVal.getItem(0).matrix;
    return [e, f];
  });
  expect(pickup[0]).toBe(180);
  expect(pickup[1]).toBeCloseTo(237.9064);
  expect(await rock.getAttribute('transform')).toBe(await diagram.locator('[data-craft="harvester"]').getAttribute('transform'));
  await expect(diagram.locator('[data-feed]')).toHaveCount(1);
  await expect(diagram.locator('[data-cargo="wire"]')).toHaveCount(1);
  await expect(diagram.locator('[data-cargo="clip"]')).toHaveCount(1);
  await diagram.scrollIntoViewIfNeeded();
  await change(page, { availableMatter: 0, acquiredMatter: 3, ticks: 96404 });
  await states('idle', 'working', 'working');
  await expect(diagram).toHaveAccessibleName(/wire drones collect stored matter/);
  await expect(diagram.locator('[data-quarry]')).toHaveCount(0);
  await expect(rock).toHaveAttribute('data-taking', 'true');
  // The stored load drops into the near furnace, clear of the depleted quarry.
  const point = await rock.evaluate((g: SVGGElement) => {
    const { e, f } = g.transform.baseVal.getItem(0).matrix;
    return [e, f];
  });
  const drop = .4 ** 2 * (3 - 2 * .4);
  expect(point[0]).toBe(180);
  expect(point[1]).toBeCloseTo(242 + 11 * drop, 2);
  await expect(diagram.locator('[data-furnace="hot"]')).toHaveCount(1);
  await expect(diagram.locator('[data-extrusion]')).toHaveCount(0);
  await change(page, { ticks: 96560 });
  await expect(diagram.locator('[data-cargo="matter"]')).toHaveCount(0);
  await expect(diagram.locator('[data-extrusion]')).toHaveCount(1);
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
  await expect(diagram.locator('[data-furnace="hot"], [data-extrusion]')).toHaveCount(0);
  await expect(diagram.locator('[data-cargo]')).toHaveCount(0);
  await expect(diagram.locator('[data-reserve]')).toHaveCount(2);
  await expect(diagram.locator('[data-feed], .finished-clip')).toHaveCount(0);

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
      ['Pass', /pass matter/], ['Wind', /drawing drum/], ['Load', /feed wire/], ['Press', /bends the wire/], ['Live', /wire drones/],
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

test('the two rows fill independently and keep the actual production rates', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, 390, { ...ground, farmRate: 10_000, factoryLevel: 0, wireDroneLevel: 0 });
  const yard = page.locator('.wire-open .drone-line');
  const counts = async (harvesters: number, wire: number, presses: number) => {
    await expect(yard.locator('[data-craft="harvester"]')).toHaveCount(harvesters);
    await expect(yard.locator('[data-craft="wire"]')).toHaveCount(wire);
    await expect(yard.locator('.workshop-mega')).toHaveCount(presses);
    await expect(yard.locator('.conveyor')).toHaveCount(presses);
  };
  await counts(1, 0, 0);
  await change(page, { harvesterLevel: 100, wireDroneLevel: 1, factoryLevel: 1 });
  await counts(2, 1, 1);
  await change(page, { wireDroneLevel: 2 });
  await counts(2, 2, 1);
  await change(page, { factoryLevel: 2 });
  await counts(2, 2, 2);
  await expect(page.locator('.wire-mill dd')).toHaveText(['100K', '1.6K', '80%']);
  await expect(yard.locator('[data-drum]')).toHaveCount(1);
  await expect(yard.locator('[data-feed]')).toHaveCount(2);
  await expect(yard.locator('[data-cargo="wire"][data-carrying="true"]')).toHaveCount(1);
  await expect(yard.locator('[data-cargo="wire"][data-carrying="false"]')).toHaveCount(1);
  // The small and enlarged machines must not share SVG clip paths.
  await page.locator('.wire-open').click();
  await expect(page.locator('.wire-inspection .workshop-mega')).toHaveCount(2);
  expect(await page.evaluate(() => {
    const ids = Array.from(document.querySelectorAll('.drone-line [id]'), e => e.id);
    return ids.length > 8 && new Set(ids).size === ids.length;
  })).toBe(true);
  await change(page, { factoryLevel: 0, wireDroneLevel: 0, harvesterLevel: 0 });
  await counts(0, 0, 0);
  await expect(yard.locator('[data-cargo], [data-feed], [data-docked]')).toHaveCount(0);
});

test('the ground clips ride two sloping lanes, tip over the end and land in the tray', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await start(page, 390, ground);
  const drawing = page.locator('.wire-open .drone-line');
  await drawing.scrollIntoViewIfNeeded();
  const belt = drawing.locator('.workshop-belt > g');
  const drops = drawing.locator('.workshop-drop > g');
  const tray = drawing.locator('[data-output-tray]');
  await expect(tray).toHaveCount(1);
  await expect(tray.locator('[data-finished-clip], .finished-clip')).toHaveCount(0);
  const center = (falling: boolean) => (falling ? drops.first() : belt).evaluate((g: SVGGElement) => {
    const { e: x, f: y } = g.transform.baseVal.getItem(0).matrix;
    return { x, y };
  });
  await change(page, { ticks: 97058 });
  await expect.poll(async () => (await center(false)).x).toBeCloseTo(3.42);
  const startPoint = await center(false);
  await change(page, { ticks: 97118 });
  await expect.poll(async () => (await center(false)).x).toBeCloseTo(18.62);
  const lip = await center(false);
  expect((lip.y - startPoint.y) / (lip.x - startPoint.x)).toBeCloseTo(.46);
  await expect(belt.locator('.finished-clip')).toHaveCount(6);
  await change(page, { ticks: 97125 });
  await expect(drops).toHaveCount(2);
  const origin = await center(true);
  const shape = await drops.first().locator('path').first().getAttribute('d');
  await change(page, { ticks: 97160 });
  await expect.poll(async () => {
    const point = await center(true);
    return point.y - origin.y - .46 * (point.x - origin.x);
  }).toBeGreaterThan(40);
  expect((await center(true)).x).toBeGreaterThan(origin.x);
  expect(await drops.first().locator('path').first().getAttribute('d')).not.toBe(shape);
  await change(page, { ticks: 97240 });
  await expect(drops).toHaveCount(0);
  await expect(tray.locator('[data-finished-clip], .finished-clip')).toHaveCount(0);
});

// Compare the actual painted strand with the next turn in reel space.
// The bottom turn must be missing from the stack. A second wire on top
// of a complete ring would pass an endpoint-only check.
async function expectThread(svg: Locator, selector: string, winding = false) {
  const result = await svg.locator(selector).first().evaluate((group, winding) => {
    const stack = group.closest('[data-coil]')!;
    const lid = stack.parentNode!.querySelector('[data-reel-top]')!;
    const ring = stack.querySelector<SVGPathElement>(':scope > path')!;
    const wire = group.querySelectorAll<SVGPathElement>('path')[1];
    const a = ring.getScreenCTM()!, b = wire.getScreenCTM()!;
    const scale = (m: DOMMatrix) => Math.hypot(m.a, m.b);
    const length = ring.getTotalLength() * scale(a) / (2 * scale(b));
    const at = (d: number) => wire.getPointAtLength(winding ? wire.getTotalLength() - d : d)
      .matrixTransform(b).matrixTransform(a.inverse());
    const next = ring.getPointAtLength(ring.getTotalLength() / 2);
    return {
      offset: at(length).y - next.y,
      center: at(length).x - next.x,
      tangent: Math.abs(at(length + .25).y - at(length - .25).y),
      width: parseFloat(getComputedStyle(wire).strokeWidth) * scale(b) / scale(a),
      gauge: parseFloat(getComputedStyle(ring).strokeWidth),
      shaded: !!(group.compareDocumentPosition(lid) & Node.DOCUMENT_POSITION_FOLLOWING),
      sameFinish: getComputedStyle(wire).stroke === getComputedStyle(ring).stroke,
    };
  }, winding);
  const space = await svg.getAttribute('data-line') === 'orbit';
  expect(result.offset).toBeCloseTo(space ? 2.9 : 1.8, 1);
  expect(Math.abs(result.center)).toBeLessThan(.1);
  expect(result.tangent).toBeLessThan(.06);
  expect(result.width).toBeCloseTo(result.gauge, 2);
  expect(result.shaded && result.sameFinish).toBe(true);
}

test('the last winding runs through the guide and into the press before rethreading', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await start(page, 390, ground);
  const svg = page.locator('.wire-open .drone-line');
  await svg.scrollIntoViewIfNeeded();
  const press = '[data-feed="press"]';
  const incoming = svg.locator('[data-cargo="wire"]');
  await expect(incoming.locator(press)).toHaveCount(0);
  await expect(svg.locator(press)).toHaveAttribute('stroke-dashoffset', /^-/);
  await change(page, { ticks: 96428 }); // Empty socket, just before touchdown.
  await expect(svg.locator(press)).toHaveCount(0);
  await expect(incoming).toHaveCount(1);
  await change(page, { ticks: 96488 });
  await expect(svg.locator(press)).toHaveAttribute('stroke-dashoffset', /^0\./);
  await change(page, { ticks: 96560 });
  await expectThread(svg, press);
  await expect(svg.locator(press)).not.toHaveAttribute('stroke-dashoffset');
  await change(page, { ticks: 96896 });
  await expectThread(svg, '[data-winding-feed]', true);
  await expectThread(svg, press);
  const supply = svg.locator('[data-supply] path').last();
  const attached = await supply.getAttribute('d');
  const shear = svg.locator('[data-shear]');
  await expect(shear).toHaveAttribute('transform', 'translate(16 0)');
  const lead = svg.locator('[data-winding-feed] path').first();
  const length = () => lead.evaluate((path: SVGPathElement) => path.getTotalLength());
  await change(page, { ticks: 96974 }); // t = .955, cutter closes
  await expect(shear).toHaveAttribute('transform', 'translate(7 0)');
  await expect(supply).toHaveAttribute('d', attached!);
  const full = await length();
  await change(page, { ticks: 97016 }); // t = .99, half the span is wound up
  await expect(shear).toHaveAttribute('transform', 'translate(16 0)');
  await expect(supply).toHaveAttribute('d', attached!);
  await expect.poll(length).toBeLessThan(full * .8);
  expect(await length()).toBeGreaterThan(full * .5);
  await change(page, { ticks: 97040 }); // t = .01, same coil in the next shift
  await expect.poll(length).toBeLessThan(full * .48);
  await expect(supply).toHaveAttribute('d', attached!);
  expect(await length()).toBeGreaterThan(full * .2);
  await change(page, { ticks: 97100 });
  await expect(lead).toHaveCount(0);
  await expect(supply).toHaveAttribute('d', attached!);
});

test('the yard keeps its descending lid under the replacement from the drone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await start(page, 390, { ...ground, ticks: 96520 });
  const svg = page.locator('.wire-open .drone-line');
  await svg.scrollIntoViewIfNeeded();
  const dock = svg.locator('[data-docked]');
  const top = dock.locator('[data-reel-top]');
  const rotor = top.locator('[data-rotor]');
  const y = () => top.evaluate((node: SVGGElement) => node.transform.baseVal.getItem(0).matrix.f);
  const startY = await y();
  const startTurn = await rotor.getAttribute('transform');
  const full = await dock.locator('[data-coil] > *').count();
  await change(page, { ticks: 97020 });
  await expect(rotor).not.toHaveAttribute('transform', startTurn!);
  expect(await y()).toBeGreaterThan(startY);
  expect(await dock.locator('[data-coil] > *').count()).toBeLessThan(full);
  await change(page, { ticks: 97520 });
  await expect(dock.locator('[data-coil]')).toHaveCount(0);
  await expect(top).toHaveAttribute('transform', 'translate(0 6)');
  await expect(dock.locator('[data-reel-base]')).toHaveAttribute('transform', 'translate(0 6)');
  await expect(svg.locator('[data-carrying="true"]')).toHaveCount(1);
  await change(page, { ticks: 97668 });
  await expect(top).toHaveAttribute('transform', 'translate(0 -8)');
  await expect(dock.locator('[data-coil] > *')).toHaveCount(7);
  await expect(svg.locator('[data-carrying="true"]')).toHaveCount(0);
});

test('probes carry ore and reels across the deck and only the seated reel feeds the press', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await start(page, 390, { ticks: 96192 });
  const svg = page.locator('.wire-open .drone-line');
  await svg.scrollIntoViewIfNeeded();
  await expect(svg.locator('[data-platform]')).toHaveCount(1);
  const harvester = svg.locator('[data-craft="harvester"]');
  const ore = svg.locator('[data-cargo="matter"]');
  const pickup = await harvester.getAttribute('transform');
  await expect(ore).toHaveAttribute('transform', `${pickup} scale(1)`);
  await change(page, { ticks: 96320 });
  await expect(harvester).toHaveAttribute('transform', 'translate(109 73)');
  await expect(ore).toHaveAttribute('transform', 'translate(109 73) scale(1)');
  expect(await harvester.getAttribute('transform')).not.toBe(pickup);
  await change(page, { ticks: 96466 });
  await expectThread(svg, '[data-feed="wind"]', true);
  await expectThread(svg, '[data-feed="press"]');
  await change(page, { ticks: 96650 });
  const magnet = svg.locator('[data-craft="wire"]');
  const cargo = svg.locator('[data-cargo="wire"]');
  await expect(svg.locator('[data-feed]')).toHaveCount(0);
  const flight = await magnet.getAttribute('transform');
  await expect(cargo).toHaveAttribute('transform', flight!);
  expect(await cargo.evaluate((node: SVGGElement) => node.transform.baseVal.getItem(0).matrix.f)).toBeLessThan(45);
  await change(page, { ticks: 96810 });
  await expect(cargo).toHaveCount(0);
  await expect(magnet).not.toHaveAttribute('transform', flight!);
  await expectThread(svg, '[data-docked] [data-feed="press"]');
});

test('the empty orbital lid stays on its spindle while an unused full reel goes to storage', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await start(page, 390, { ticks: 96320, wire: 100 });
  const drawing = page.locator('.wire-open .drone-line');
  await drawing.scrollIntoViewIfNeeded();
  const core = drawing.locator('[data-docked]');
  // The bounding box of the rotating spokes changes with the angle.
  // Measure the outside flange, which has a fixed diameter.
  const flange = core.locator('ellipse').first();
  // Firefox rounds each rectangle edge to 1/60 CSS pixel. Project the
  // actual rim diameter so translating a fixed flange can't change it.
  const width = () => flange.evaluate(rim => {
    const ellipse = rim as SVGEllipseElement;
    const { a, b } = ellipse.getScreenCTM()!;
    return ellipse.getBBox().width * Math.hypot(a, b);
  });
  const diameter = await width();
  expect(diameter).toBeGreaterThan(10);
  await change(page, { ticks: 96608 });
  await expect(core).toHaveAttribute('transform', 'translate(249 78)');
  await expect(core.locator('[data-reel-top]')).toHaveAttribute('transform', 'translate(0 10)');
  await expect(core.locator('[data-coil]')).toHaveCount(0);
  expect(await width()).toBeCloseTo(diameter);
  await change(page, { factoryLevel: 0 });
  await expect(drawing).toHaveAttribute('data-press', 'absent');
  await expect(core).toHaveAttribute('transform', 'translate(249 101)');
  expect(await width()).toBeCloseTo(diameter);
  await change(page, { ticks: 96650 });
  await expect(core).toHaveCount(0);
  await expect(drawing.locator('[data-reserve="wire"]')).toHaveCount(1);
});

test('exploration and mill activity scale independently without moving cargo on a speed change', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await start(page, 390, { ticks: 96320, probeCount: 1, probeSpeed: 1, probeNav: 1 });
  const svg = page.locator('.wire-open .drone-line');
  await svg.scrollIntoViewIfNeeded();
  const ships = svg.locator('[data-scout]');
  const ore = svg.locator('[data-cargo="matter"]');
  await expect(ships).toHaveCount(1);
  await expect(ore).toHaveAttribute('transform', 'translate(109 73) scale(1)');
  const old = await ships.first().getAttribute('transform');
  await change(page, { ticks: 96328 });
  await expect(ships.first()).not.toHaveAttribute('transform', old!);
  const inTransit = await ore.getAttribute('transform');
  const flange = svg.locator('[data-docked] ellipse').first();
  const diameter = () => flange.evaluate(rim => rim.getBoundingClientRect().width);
  const small = await diameter();
  await change(page, {
    probeCount: 1e48, harvesterLevel: 1e12, wireDroneLevel: 1e12, factoryLevel: 1e12, availableMatter: 1e48,
  });
  await expect(ships).toHaveCount(12);
  expect(await diameter()).toBeGreaterThan(small * 1.15);
  await expect(ore).toHaveAttribute('transform', inTransit!);
  await expect(svg.locator('[data-cargo="clip"] > g')).toHaveCount(3);
  // 35 animation units would still be upstream of the die at the original speed.
  await change(page, { ticks: 96398 });
  await expect(svg.locator('[data-feed]')).toHaveCount(2);
  await change(page, { sliderPos: 200, wire: 0, ticks: 96540 });
  await expect(svg.locator('[data-cargo], [data-feed]')).toHaveCount(0);
  await expect(svg.locator('[data-punch]')).toHaveAttribute('transform', 'translate(0 0)');
  const cruising = await ships.first().getAttribute('transform');
  await change(page, { ticks: 96640 });
  await expect(ships.first()).not.toHaveAttribute('transform', cruising!);
  await change(page, { probeNav: 0 });
  const parked = await ships.first().getAttribute('transform');
  await change(page, { ticks: 96840 });
  await expect(ships.first()).toHaveAttribute('transform', parked!);
});

test('each orbital close-up animates the selected work and respects reduced motion and storage', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const setup = { ticks: 96320, wire: 0, wireDroneLevel: 1.8 };
  await start(page, 320, { ...setup, probeCount: 12 });
  const original = await saveText(page);
  const saved = () => page.evaluate(() => localStorage.getItem('upc_v2'));
  const before = await saved();
  await page.locator('.wire-open').click();
  const dialog = page.locator('.wire-inspection');
  const svg = dialog.getByRole('img');
  const select = (name: string) => dialog.getByRole('button', { name, exact: true }).click();
  await expect(dialog.locator('.orbit-counts b')).toHaveText(['1', '1', '1']);
  await select('Pass');
  const ore = svg.locator('[data-cargo="matter"]');
  const pickup = await ore.getAttribute('transform');
  await change(page, { ticks: 96480 });
  await expect(ore).not.toHaveAttribute('transform', pickup!);
  await select('Wind');
  await expect(dialog.locator('.orbit-counts [data-selected]')).toContainText('Wire Probes');
  await expect(svg.locator('[data-feed]')).toHaveCount(0);
  await change(page, { ticks: 96560 });
  await expect(svg.locator('[data-feed]')).toHaveCount(1);
  const wheel = svg.locator('[data-rollers] [transform^="rotate"]').first();
  const angle = await wheel.getAttribute('transform');
  await change(page, { ticks: 96640 });
  await expect(wheel).not.toHaveAttribute('transform', angle!);
  await select('Load');
  const reel = svg.locator('[data-cargo="wire"]');
  await expect(reel).toHaveAttribute('transform', 'translate(189 89)');
  await change(page, { ticks: 96798 });
  await expect(reel).not.toHaveAttribute('transform', 'translate(189 89)');
  await expect(svg.locator('[data-docked] [data-reel-top]')).toHaveAttribute('transform', 'translate(0 10)');
  await expect(svg.locator('[data-docked] [data-coil]')).toHaveCount(0);
  await select('Press');
  await change(page, { ticks: 96866 });
  await expect(svg.locator('[data-punch]')).toHaveAttribute('transform', 'translate(0 18)');
  await change(page, { ticks: 97000 });
  await expect(svg.locator('[data-cargo="clip"]')).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await select('Wind');
  const frozen = await svg.innerHTML();
  await change(page, { ticks: 97300 });
  await expect.poll(() => svg.innerHTML()).toBe(frozen);
  await change(page, { wireDroneLevel: 0, wire: 10 });
  await expect(svg.locator('[data-feed], [data-rollers]')).toHaveCount(0);
  await expect(dialog.getByRole('status')).toHaveText('No wire is being drawn.');
  expect(await saved()).toBe(before);
  // Undo only this fixture's clock, stock and equipment edits.
  await change(page, setup);
  expect(await saveText(page)).toBe(original);
});

test('a wire probe docks in orbit, then holds the handoff pose under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await start(page, 390, { ticks: 96320 });
  const view = page.locator('.wire-open .drone-line');
  await view.scrollIntoViewIfNeeded();
  await expect(view).toHaveAttribute('data-line', 'orbit');
  await expect(view.locator('[data-frame]')).toHaveCount(0);
  await expect(view).toHaveAccessibleName(/pass matter to the wire probes.*orbital factory/);
  await change(page, { ticks: 96682 });
  await expect(view.locator('[data-docked] [data-reel-top]')).toHaveAttribute('transform', 'translate(0 10)');
  await expect(view.locator('[data-docked] [data-coil]')).toHaveCount(0);
  await expect(view.locator('[data-cargo="wire"]')).toHaveCount(1);
  await change(page, { ticks: 96824 });
  await expect(view.locator('[data-docked]')).toHaveCount(1);
  await expect(view.locator('[data-docked] [data-reel-top]')).toHaveAttribute('transform', 'translate(0 -12)');
  await expect(view.locator('[data-docked] [data-coil] > *')).toHaveCount(7);
  await expect(view.locator('[data-cargo="wire"]')).toHaveCount(0);
  await expect(view.locator('[data-punch]')).toHaveAttribute('transform', 'translate(0 18)');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const ore = view.locator('[data-cargo="matter"]');
  await expect(ore).toHaveAttribute('transform', 'translate(109 73) scale(1)');
  await change(page, { ticks: 97000, harvesterRate: 4 });
  await expect(page.locator('.wire-mill dd')).toHaveText(['400', '400', '40%']);
  await expect(ore).toHaveAttribute('transform', 'translate(109 73) scale(1)');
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
    ['Press', /launch rails/], ['Live', /orbital factory/],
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
  await expect(figure).toHaveAccessibleName(/factory port/);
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
  const winding = await detail();
  await page.clock.runFor(960);
  expect(await detail()).toBeGreaterThan(winding);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.runFor(240);
  const fixed = await detail();
  await page.clock.runFor(960);
  expect(await detail()).toBe(fixed);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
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

  test('a large orbital fleet keeps the handoffs legible at phone width', async ({ page }) => {
    await start(page, 390, JSON.parse(readFileSync('dev-saves/06-phase3-space.json', 'utf8')));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => document.fonts.ready);
    const mill = page.locator('.wire-mill');
    await expect(mill.locator('[data-scout]')).toHaveCount(6);
    await expect(mill).toHaveScreenshot('orbital-fleet.png', { scale: 'device' });
    await mill.locator('.wire-open').tap();
    await expect(page.locator('.orbit-counts b')).toHaveText(['500K', '500K', '50K']);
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
