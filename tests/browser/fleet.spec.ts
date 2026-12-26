import { openGame } from './openGame';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { A } from '../../src/game/artifacts';
import { PROBE_ATTRIBUTES } from '../../src/game/probes';
import type { GameState, Ship } from '../../src/game/state';

async function openFleet(page: Page, width: number, changes: Partial<GameState> = {}) {
  const save = JSON.parse(readFileSync('dev-saves/07-phase3-endgame.json', 'utf8'));
  await page.setViewportSize({ width, height: 760 });
  await page.addInitScript(state => {
    localStorage.setItem('upc_v2', JSON.stringify(state));
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
  }, { ...save, ...changes, randomState: 123 });
  await openGame(page);
  if (width < 768) await page.getByRole('tab', { name: 'Fleet' }).click();
  await expect(page.getByRole('heading', { name: 'Space Exploration' })).toBeVisible();
}

async function update(page: Page, changes: Partial<GameState> = {}) {
  return page.evaluate(async changes => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    const state: GameState = game.state;
    Object.assign(state, changes);
    game.publish();
    return { unused: state.unusedClips, launched: state.probesLaunched, count: state.probeCount,
      trust: state.probeTrust, speed: state.probeSpeed, yomi: state.yomi, max: state.maxTrust, honor: state.honor };
  }, changes);
}

test('exact launch funds keep a stranded fleet playable, and buy only one probe', async ({ page }) => {
  await openFleet(page, 320, { unusedClips: 1e17 - 16, probeCount: 0, probesLaunched: 0 });
  const launch = page.getByRole('button', { name: /Launch Probe/ });
  await expect(launch).toBeDisabled();
  await update(page, { unusedClips: 1e17 });
  await expect(launch).toBeEnabled();
  await launch.click();
  expect(await update(page)).toMatchObject({ unused: 0, launched: 1, count: 1 });
  await expect(launch).toBeDisabled();
});

test('the cost to raise the trust ceiling shows its fractional honor', async ({ page }) => {
  await openFleet(page, 390, { honor: 91117, maxTrust: 40 });
  const limit = page.getByRole('button', { name: /91,117\.99 honor/ });
  await expect(limit).toBeDisabled();
  await update(page, { honor: 91117.99 });
  await expect(limit).toBeEnabled();
  await limit.click();
  expect(await update(page)).toMatchObject({ honor: 0, max: 50 });
  await expect(limit).toBeDisabled();
});

test('the exploration scale distinguishes the first probe from zero and almost complete from done', async ({ page }) => {
  await openFleet(page, 320);
  const scale = page.getByRole('progressbar', { name: 'Universe explored' });
  const panel = page.locator('.section-card').filter({ has: scale });
  const svg = scale.locator('svg');
  let previous = '';
  for (const [colonized, text] of [[0, '0%'], [3.33e-24, '0.00000000000000000000000333%'],
    [3.71036252908e-15, '0.0000000000000037103625291%'], [.027, '0.027%'],
    [1, '1%'], [25, '25%'], [50, '50%'], [75, '75%'], [99.9, '99.9%'], [99.99999999999999, '99.99999999999999%'], [100, '100%']] as const) {
    await update(page, { colonized });
    await expect(scale).toHaveAttribute('aria-valuenow', String(colonized));
    await expect(scale).toHaveAttribute('aria-valuetext', text);
    await expect(svg).toHaveAttribute('data-sectors', String(Math.floor(colonized * 200 / 100)));
    await expect(svg.locator('pattern')).toHaveCount(1);
    await expect(svg.locator('[fill*="fog"]')).toHaveCount(colonized === 100 ? 0 : 1);
    const next = await svg.innerHTML();
    expect(next).not.toBe(previous);
    await update(page, { ticks: 400 });
    expect(await svg.innerHTML()).toBe(next);
    previous = next;
    await expect(panel.locator('.stat-value').first()).toHaveText(text);
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});

for (const width of [320, 1280]) {
  test(`assigned trust and free artifact points stay separate at ${width}px`, async ({ page }) => {
    await openFleet(page, width, {
      yomi: 117425, probeTrust: 40, collectedArtifacts: [A.ABANDONED_HYPERBOLIC_SOLITON, A.BATTLE_BEACON],
      activeArtifacts: [A.BATTLE_BEACON],
    });
    const up = page.getByRole('button', { name: 'Increase Speed', exact: true });
    const down = page.getByRole('button', { name: 'Decrease Speed', exact: true });
    const panel = page.locator('.section-card').filter({ has: up });
    await expect(up).toBeDisabled();
    await expect(down).toHaveAccessibleDescription('5 assigned, 0 available');
    await page.getByRole('button', { name: 'Artifact map' }).click();
    await page.locator('.artifact-item').filter({ hasText: 'Probe speed +3' }).getByRole('button', { name: 'Use' }).click();
    await page.keyboard.press('Escape');
    await expect(panel.getByText('Artifact bonuses cost no trust.')).toBeVisible();
    await expect(down).toHaveAccessibleDescription(/5 assigned.*3 from artifacts.*8 effective.*0 available/);
    await page.getByRole('button', { name: /117,425 yomi/ }).click();
    await expect(up).toBeEnabled();
    await expect(up).toHaveAccessibleDescription(/1 available/);
    await up.press('Enter');
    expect(await update(page)).toMatchObject({ speed: 6, trust: 41, yomi: 0 });
    await expect(up).toBeDisabled();
    await expect(down).toHaveAccessibleDescription(/6 assigned.*3 from artifacts.*9 effective.*0 available/);
    await expect(panel.getByRole('button', { name: 'Decrease Combat' })).toHaveAccessibleDescription(/3 from artifacts/);
    await expect(panel.getByRole('button', { name: 'Increase Exploration' })).toHaveAccessibleDescription('5 assigned, 0 available');
    const min = width < 768 ? 40 : 28;
    for (const button of await panel.locator('.probe-grid button').all()) {
      const bounds = (await button.boundingBox())!;
      expect(Math.min(bounds.width, bounds.height)).toBeGreaterThanOrEqual(min);
    }
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  });
}

for (const [name, modifications] of [
  ['survey', { probeNav: 4, probeRep: 7, probeHaz: 4, probeFac: 0, probeHarv: 0, probeWire: 0, probeCombat: 0 }],
  ['fitted', {}],
] as const) {
  test(`probe drawing baseline for ${name} equipment`, async ({ page }) => {
    await openFleet(page, 390, { activeArtifacts: [], ...modifications });
    await expect(page.locator('.probe-inspect')).toHaveScreenshot(`probe-${name}.png`);
  });
}

test('the discovery map reveals surveyed sectors at 46 percent', async ({ page }) => {
  await openFleet(page, 390, { colonized: 46, probeCount: 1e6 });
  await expect(page.locator('.universe-progress')).toHaveScreenshot('survey-route.png');
});

test('all eight probe fittings follow allocated points and stay still between edits', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFleet(page, 390, { activeArtifacts: [], probeTrust: 40 });
  const diagram = page.locator('.probe-inspect');
  const grid = page.locator('.probe-grid');
  const original = await diagram.innerHTML();
  await update(page, { ticks: 4003, probeCount: 2e13 });
  expect(await diagram.innerHTML()).toBe(original);
  for (const [index, key] of PROBE_ATTRIBUTES.entries()) {
    const part = diagram.locator(`[data-probe-part="${key}"]`);
    const down = grid.locator('.probe-row').nth(index).getByRole('button', { name: /^Decrease / });
    const up = grid.locator('.probe-row').nth(index).getByRole('button', { name: /^Increase / });
    await expect(part).toHaveAttribute('data-level', '5');
    const before = await part.innerHTML();
    await expect(up).toBeDisabled();
    await down.click();
    await expect(part).toHaveAttribute('data-level', '4');
    await expect(part).toHaveAttribute('data-selected', 'true');
    expect(await part.innerHTML()).not.toBe(before);
    await expect(diagram.locator('[data-level="5"]')).toHaveCount(7);
    await up.click();
    await expect(up).toBeDisabled();
    expect(await part.innerHTML()).toBe(before);
  }
});

test('probe inspection works with the keyboard and distinguishes artifacts from available trust', async ({ page }) => {
  const artifact = A.ABANDONED_HYPERBOLIC_SOLITON;
  await openFleet(page, 320, {
    activeArtifacts: [artifact], collectedArtifacts: [artifact], probeSpeed: 0, probeTrust: 36,
  });
  const open = page.getByRole('button', { name: 'Inspect probe design' });
  const dialog = page.getByRole('dialog', { name: 'Von Neumann Probe Design' });
  await open.press('Enter');
  const choose = dialog.getByRole('combobox', { name: 'Probe subsystem' });
  await expect(choose).toHaveValue('probeSpeed');
  await expect(dialog.getByRole('button', { name: 'Decrease Speed' })).toBeDisabled();
  await expect(dialog.getByRole('status')).toContainText('3 effective, including 3 from artifacts.');
  await dialog.getByRole('button', { name: 'Select next probe subsystem' }).press('Space');
  await expect(choose).toHaveValue('probeNav');
  await choose.selectOption('probeSpeed');
  expect(await update(page)).toMatchObject({ speed: 0, trust: 36 });
  const plus = dialog.getByRole('button', { name: 'Increase Speed' });
  await plus.press('Enter');
  await expect(plus).toBeDisabled();
  await expect(dialog.getByRole('group', { name: 'Speed' })).toBeFocused();
  await expect(dialog.getByRole('status')).toContainText('4 effective, including 3 from artifacts.');
  await expect(dialog.locator('[data-probe-part="probeSpeed"]')).toHaveAttribute('data-level', '4');
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await expect(open.locator('[data-probe-part="probeSpeed"]')).toHaveAttribute('data-level', '4');
  expect(await update(page)).toMatchObject({ speed: 1, trust: 36 });
});

test('factory tap, rotation and Back preserve the live design without unlocking combat', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true });
  try {
    const page = await context.newPage();
    const early = JSON.parse(readFileSync('dev-saves/06-phase3-space.json', 'utf8'));
    await openFleet(page, 1024, {
      ...early, projectFlags: { ...early.projectFlags, 131: 0 }, probeFac: 1, probeCombat: 0, activeArtifacts: [],
    });
    const before = await update(page);
    const open = page.locator('.probe-inspect');
    const dialog = page.getByRole('dialog', { name: 'Von Neumann Probe Design' });
    await open.tap();
    const picker = dialog.getByRole('combobox');
    await expect(picker).toHaveValue('probeFac');
    await expect(dialog.locator('[data-probe-part]')).toHaveCount(7);
    await expect(picker.locator('option[value="probeCombat"]')).toHaveCount(0);
    for (const [width, height] of [[320, 568], [690, 320], [1280, 800], [375, 620], [390, 760]]) {
      await page.setViewportSize({ width, height });
      await expect(picker).toHaveValue('probeFac');
      await expect(dialog).toBeInViewport({ ratio: .99 });
      expect(await dialog.locator('.machine-interior').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    await picker.selectOption('probeHarv');
    await expect(dialog.locator('[data-probe-part="probeHarv"]')).toHaveAttribute('data-selected', 'true');
    await dialog.locator('.probe-pick').tap();
    await expect(picker).toHaveValue('probeFac');
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(open).toBeFocused();
    await expect(page.locator('#section-tab-Fleet')).toHaveAttribute('aria-selected', 'true');
    expect(await update(page)).toEqual(before);
    await page.setViewportSize({ width: 690, height: 320 });
    await expect.poll(() => open.evaluate(button => {
      const box = button.getBoundingClientRect();
      return box.top >= document.querySelector('.app-header')!.getBoundingClientRect().bottom &&
        box.bottom <= document.querySelector('.section-tabs')!.getBoundingClientRect().top;
    })).toBe(true);
  } finally { await context.close(); }
});

test('probe design stays with its controls across desktop, tablet and phone layouts', async ({ page }) => {
  await openFleet(page, 1280);
  await page.evaluate(() => document.fonts.ready);
  const control = page.getByRole('button', { name: 'Decrease Speed', exact: true });
  await control.evaluate(button => button.setAttribute('data-focus-witness', 'original'));
  await control.focus();
  for (const width of [1280, 1024, 810, 390, 690, 800, 1280]) {
    await page.setViewportSize({ width, height: width === 690 ? 320 : 720 });
    if (width < 768) {
      await expect(page.locator('#section-tab-Fleet')).toHaveAttribute('aria-selected', 'true');
      const headings = page.locator('main .section-card:visible h2');
      await expect(headings).toHaveText(['Space Exploration', 'Von Neumann Probe Design', 'Combat']);
    } else {
      await expect(page.getByRole('tablist')).toHaveCount(0);
      const offset = await control.evaluate(button => {
        const grid = button.closest('main')!;
        const panel = button.closest('.section-card')!.getBoundingClientRect();
        const above = grid.querySelector(matchMedia('(min-width: 1000px)').matches ? '.col-right' : '.col-left')!;
        const rect = above.getBoundingClientRect();
        return {
          horizontal: panel.left - rect.left,
          vertical: panel.top - rect.bottom - parseFloat(getComputedStyle(grid).rowGap),
        };
      });
      expect(Math.abs(offset.horizontal)).toBeLessThan(1);
      expect(Math.abs(offset.vertical)).toBeLessThan(1);
    }
    await expect(control).toHaveAttribute('data-focus-witness', 'original');
    await expect(control).toBeFocused();
    await expect.poll(() => control.evaluate(button => {
      const rect = button.getBoundingClientRect();
      return rect.top >= document.querySelector('.app-header')!.getBoundingClientRect().bottom &&
        rect.bottom <= (document.querySelector('.section-tabs')?.getBoundingClientRect().top ?? innerHeight);
    })).toBe(true);
  }
});

test('a tall fleet column leaves a single panel gap above strategy on tablets', async ({ page }) => {
  const save = JSON.parse(readFileSync('dev-saves/06-phase3-space.json', 'utf8'));
  await page.addInitScript(() => localStorage.setItem('paperclips.density', 'compact'));
  await openFleet(page, 800, { ...save, battleFlag: 0 });
  await page.evaluate(() => document.fonts.ready);
  for (const width of [768, 800, 999]) {
    await page.setViewportSize({ width, height: 1280 });
    // On Windows WebKit the always-present scrollbar occupies part of
    // the media viewport. Check that phone layout too, then measure the
    // grid at the requested CSS width, including its exact breakpoints.
    const gutter = await page.evaluate(width => matchMedia(`(width: ${width}px)`).matches
      ? 0 : innerWidth - document.documentElement.clientWidth, width);
    if (gutter > 0) {
      if (width - gutter < 768) {
        await expect(page.getByRole('tablist')).toBeVisible();
        await expect(page.locator('.app-body')).toHaveCSS('display', 'flex');
      }
      await page.setViewportSize({ width: width + gutter, height: 1280 });
    }
    expect(await page.evaluate(width => matchMedia(`(width: ${width}px)`).matches, width)).toBe(true);
    await expect(page.locator('.app-body')).toHaveCSS('display', 'grid');
    const gap = await page.locator('.app-body').evaluate(grid => {
      const center = grid.querySelector('.col-center')!.getBoundingClientRect();
      const right = grid.querySelector('.col-right')!.getBoundingClientRect();
      return right.top - center.bottom - parseFloat(getComputedStyle(grid).rowGap);
    });
    expect(Math.abs(gap)).toBeLessThan(1);
  }
});

test('the receiver distinguishes contacts by shape, clips edges and retires each burst', async ({ page }) => {
  await openFleet(page, 390);
  const ship = (side: Ship['side'], x: number, y: number, age?: number): Ship => ({
    x, y, side, vx: 0, vy: 0, gx: 0, gy: 0, alive: age === undefined, framesDead: age ?? 0,
  });
  await update(page, { battleFlag: 1, battles: [{
    id: 3, name: 'Contact test', scale: 20e6, unitSize: 20e6,
    initialClipProbes: 4e9, initialDrifterProbes: 1e9, clipProbes: 3e9, drifterProbes: 1e9,
    territory: 0, leftShips: 13, rightShips: 1, timer: 0, battleClock: 0, masterClock: 0,
    endDelay: 0, over: false, result: null, honor: 0, honorApplied: false,
    probeShips: [ship('probe', 20, 20), ship('probe', 310, 40),
      ...Array.from({ length: 11 }, (_, i) => ship('probe', 16 + 27 * i, 90, i))],
    drifterShips: [ship('drifter', 80, 20)],
  }] });
  const grid = page.locator('.battle-report-grid');
  const probes = page.getByRole('meter', { name: 'Probes', exact: true });
  const drifters = page.getByRole('meter', { name: 'Drifters', exact: true });
  // Two of thirteen probes are still fighting. The bursts are cosmetic.
  await expect(probes).toHaveAttribute('aria-valuenow', '15.4');
  await expect(drifters).toHaveAttribute('aria-valuenow', '100');
  await expect(grid.locator('dt').last()).toHaveText('Loss per marker');
  await expect(grid.locator('dd').last()).toHaveText('Up to 20.0 million');
  const canvas = page.locator('.combat-canvas');
  const read = () => canvas.evaluate((el: HTMLCanvasElement) => {
    const { width, height } = el;
    const image = el.getContext('2d')!.getImageData(0, 0, width, height).data;
    const red = (x: number, y: number) => image[4 * (y * width + x)];
    // Measure the ink width on each row of the two marker cores.
    const rows = (x: number, ink: number) => Array.from({ length: 8 }, (_, j) =>
      Array.from({ length: 8 }, (_, i) => red(x - 4 + i, 36 + j)).filter(r => r === ink).length);
    const flashes = Array.from({ length: 11 }, (_, i) => {
      let peak = 0;
      for (let y = 158; y < 202; y++) for (let x = 10; x < 54; x++) {
        peak = Math.max(peak, red(x + 54 * i, y));
      }
      return peak;
    });
    return { probe: rows(40, 255), drifter: rows(160, 0), edge: [red(619, 80), red(0, 81)], flashes };
  });
  await expect.poll(async () => (await read()).edge).toEqual([255, 37]);
  const { probe, drifter, flashes } = await read();
  expect(probe).toEqual([2, 2, 2, 8, 8, 2, 2, 2]);
  expect(drifter).toEqual([2, 4, 6, 8, 8, 6, 4, 2]);
  expect(flashes[0]).toEqual(255);
  for (let i = 1; i <= 10; i++) expect(flashes[i]).toBeLessThan(flashes[i - 1]);
  expect(flashes[10]).toEqual(37);

  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    const battle = game.state.battles[0];
    battle.drifterShips[0].alive = false;
    Object.assign(battle, { over: true, result: 'victory', endDelay: 1 });
    game.publish();
  });
  await expect(page.locator('.battle-outcome')).toHaveText('Victory');
  await expect(drifters).toHaveAttribute('aria-valuenow', '0');
  await expect(drifters.locator('i')).toHaveCSS('width', '0px');
  await expect(grid.locator('dd').nth(1)).toHaveText('0');
  await expect(probes).toHaveAttribute('aria-valuenow', '15.4');
});

test('idle and reduced-motion views keep the combat report without flashes or a blank canvas', async ({ page }) => {
  await openFleet(page, 390, { probeCount: 1e10, drifterCount: 2e9, probeHaz: 10 });
  const panel = page.locator('.section-card').filter({ has: page.getByRole('heading', { name: 'Combat', exact: true }) });
  const canvas = panel.locator('canvas');
  const status = panel.getByRole('status');
  await expect(panel.locator('.listening-post')).toBeVisible();
  await expect(status).toContainText('Awaiting drifter attack');
  await expect(canvas).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const battleName = await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const loop = '/src/game/loop.ts';
    const { game } = await import(path);
    const { tick } = await import(loop);
    for (let i = 0; i < 114; i++) tick(game.state);
    game.publish();
    return game.state.battles[0].name;
  });
  await expect(status).toContainText(battleName);
  await expect(panel.getByText('Probes', { exact: true })).toBeVisible();
  await expect(panel.getByText('Drifters', { exact: true })).toBeVisible();
  await expect(canvas).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(canvas).toBeVisible();
  await expect(panel.locator('.listening-post')).toHaveCount(0);
  await expect(canvas).toHaveAttribute('aria-hidden', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(canvas).toHaveCount(0);
  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    Object.assign(game.state.battles[0], { over: true, result: 'defeat', honorApplied: true, honor: -12, endDelay: 3 });
    game.publish();
  });
  await expect(status).toContainText(battleName);
  await expect(status).toContainText(/defeat/i);
  await expect(status).toContainText('-12 honor');
  const probes = panel.getByRole('meter', { name: 'Probes', exact: true });
  await expect(probes).toHaveAttribute('aria-valuenow', '0');
  await expect(probes.locator('i')).toHaveCSS('width', '0px');
  await expect(panel.locator('.battle-report-grid dd').first()).toHaveText('0');
  await update(page, { battles: [], drifterCount: 0 });
  await expect(status).toHaveText('No active battle');
  await expect(panel.locator('.listening-post')).toBeVisible();
  await expect(canvas).toHaveCount(0);
});
