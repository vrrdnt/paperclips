import { openGame } from './openGame';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('the first controls stay mounted through startup and change once per import', async ({ page }) => {
  await page.addInitScript(() => {
    const layouts = new Set<Element>();
    const observer = new MutationObserver(changes => {
      for (const change of changes) for (const node of change.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches('.app-body')) layouts.add(node);
        for (const layout of node.querySelectorAll('.app-body')) layouts.add(layout);
      }
      if (document.body) document.body.dataset.layouts = String(layouts.size);
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await openGame(page);
  const maker = page.getByRole('button', { name: 'Make Paperclip', exact: true });
  await maker.click();
  await expect(page.locator('.header-clip-number')).toHaveText('1');
  await expect(page.locator('body')).toHaveAttribute('data-layouts', '1');
  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    game.import(game.export());
  });
  await maker.click();
  await expect(page.locator('.header-clip-number')).toHaveText('2');
  await expect(page.locator('body')).toHaveAttribute('data-layouts', '2');
});

test('inactive phone panels skip display updates and reveal current charts without losing drafts', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const epoch = new Date('2026-09-13T00:00:00Z');
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch);
  const save = JSON.parse(readFileSync('dev-saves/03-phase1-late.json', 'utf8'));
  await page.addInitScript(state => localStorage.setItem('upc_v2', JSON.stringify(state)),
    { ...save, trust: 500, operations: 0, standardOps: 0, randomState: 123 });
  await openGame(page);
  const section = (name: string) => page.getByRole('tab', { name, exact: true });
  await section('Computing').click();
  const draft = page.locator('.compute-batch-input');
  await draft.fill('12');
  const computing = page.locator('[data-section="Computing"]');
  const before = await computing.allTextContents();
  await section('Projects').click();
  await page.evaluate(() => {
    const main = document.querySelector('main')!;
    const observer = new MutationObserver(changes => {
      main.dataset.hiddenChanges = String(Number(main.dataset.hiddenChanges ?? 0) + changes.length);
    });
    for (const slot of document.querySelectorAll('.game-panel-slot[hidden]')) {
      observer.observe(slot, { childList: true, subtree: true, attributes: true, characterData: true });
    }
  });
  await page.clock.runFor(2000);
  const live = await page.evaluate(async () => {
    const modulePath = '/src/store/useGameStore.ts';
    const { snap, histories } = (await import(modulePath)).useGameStore.getState();
    return { ticks: snap.ticks, clips: snap.clips, samples: histories.portfolio.length };
  });
  expect(live.ticks).toBe(save.ticks + 200);
  expect(live.clips).toBeGreaterThan(save.clips);
  expect(live.samples).toBe(21);
  expect(await page.locator('main').getAttribute('data-hidden-changes')).toBeNull();
  await section('Computing').click();
  await expect(draft).toHaveValue('12');
  expect(await computing.allTextContents()).not.toEqual(before);
  await section('Strategy').click();
  const plot = page.locator('[data-section="Strategy"] .sparkline polyline');
  const points = () => plot.evaluate(el => (el as SVGPolylineElement).points.numberOfItems);
  expect(await points()).toBe(live.samples);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('.game-panel-slot[hidden]')).toHaveCount(0);
  await expect(draft).toHaveValue('12');
  await page.clock.runFor(300);
  expect(await points()).toBe(live.samples + 3);
});

test('offscreen fleet tabs stop painting and resume with the live battle', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const epoch = new Date('2026-09-13T00:00:00Z');
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch);
  const save = JSON.parse(readFileSync('dev-saves/06-phase3-space.json', 'utf8'));
  await page.addInitScript(save => {
    localStorage.setItem('upc_v2', JSON.stringify(save));
    const original = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (this.canvas.matches('.combat-canvas') && w === 310 && h === 150) {
        this.canvas.dataset.paints = String(Number(this.canvas.dataset.paints ?? 0) + 1);
      }
      original.call(this, x, y, w, h);
    };
  }, { ...save, probeCount: 1e8, drifterCount: 2e6, probeHaz: 10, randomState: 123 });
  await openGame(page);
  await page.getByRole('tab', { name: 'Fleet' }).click();
  await page.clock.runFor(1000);
  const canvas = page.locator('.combat-canvas');
  await expect(canvas).toBeVisible();
  await canvas.scrollIntoViewIfNeeded();
  await expect(canvas).toBeInViewport();
  const paints = async () => Number(await canvas.getAttribute('data-paints'));
  const first = await paints();
  expect(first).toBeGreaterThan(0);
  await page.clock.runFor(500);
  const second = await paints();
  expect(second).toBeGreaterThan(first);
  // A 50 ms simulation step never needs three identical 60 Hz paints.
  expect(second - first).toBeLessThanOrEqual(11);

  // The simulation keeps moving even when the player scrolls back to the fleet controls.
  const ticks = () => page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    return game.state.ticks as number;
  });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(canvas).not.toBeInViewport();
  const offscreen = await paints();
  const start = await ticks();
  await page.clock.runFor(500);
  expect(await ticks()).toBeGreaterThan(start);
  expect(await paints()).toBe(offscreen);
  await canvas.scrollIntoViewIfNeeded();
  await expect(canvas).toBeInViewport();
  await expect.poll(paints).toBeGreaterThan(offscreen);

  await page.getByRole('tab', { name: 'Production' }).click();
  await expect(canvas).toBeHidden();
  const hidden = await paints();
  await page.clock.runFor(500);
  expect(await paints()).toBe(hidden);
  await page.getByRole('tab', { name: 'Fleet' }).click();
  await expect.poll(paints).toBeGreaterThan(hidden);

  await page.locator('[data-header-actions]').click();
  await page.getByRole('button', { name: 'Changelog', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const covered = await paints();
  await page.clock.runFor(500);
  expect(await paints()).toBe(covered);
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(paints).toBeGreaterThan(covered);
});

test('reduced motion keeps tournament results and phase news without flashes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(save => {
    localStorage.setItem('upc_v2', save);
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
  }, readFileSync('dev-saves/03-phase1-late.json', 'utf8'));
  await openGame(page);
  await page.getByRole('button', { name: /^Run Tournament / }).click();
  await expect(page.locator('.payoff-grid tbody td')).toHaveCount(4);
  const highlighted = page.locator('.payoff-grid td[data-highlighted]');
  await expect(highlighted).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(highlighted).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(highlighted).toHaveCount(0);
  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    game.state.humanFlag = 0;
    game.publish();
  });
  await expect(page.locator('.phase-transition')).toBeVisible();
  await expect(page.locator('.phase-transition')).toHaveCSS('animation-name', 'none');
});

for (const [stage, section, selector] of [
  ['03-phase1-late', 'Production', '.workshop > svg'],
  ['03-phase1-late', 'Computing', '.quantum-instrument'],
  ['05-phase2-swarm', 'Production', '.wire-open .drone-line'],
]) {
  test(`a dialog parks ${selector} without stopping production`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const epoch = new Date('2026-09-13T00:00:00Z');
    await page.clock.install({ time: epoch });
    await page.clock.pauseAt(epoch);
    const save = JSON.parse(readFileSync(`dev-saves/${stage}.json`, 'utf8'));
    await page.addInitScript(save => localStorage.setItem('upc_v2', JSON.stringify(save)),
      { ...save, wire: 2e9, randomState: 123 });
    await openGame(page);
    await page.getByRole('tab', { name: section, exact: true }).click();
    const drawing = page.locator(selector);
    await drawing.scrollIntoViewIfNeeded();
    await page.clock.runFor(250);
    await drawing.evaluate(el => {
      let count = 0;
      new MutationObserver(() => document.body.dataset.paints = String(++count))
        .observe(el, { childList: true, attributes: true, subtree: true });
    });
    const paints = async () => Number(await page.locator('body').getAttribute('data-paints'));
    await page.clock.runFor(500);
    expect(await paints()).toBeGreaterThan(0);
    await page.locator('[data-header-actions]').click();
    await page.getByRole('button', { name: 'Changelog', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.clock.runFor(250);
    const parked = await paints();
    await page.clock.runFor(1000);
    const live = await page.evaluate(async () => {
      const modulePath = '/src/store/useGameStore.ts';
      const { snap } = (await import(modulePath)).useGameStore.getState();
      return { ticks: snap.ticks, clips: snap.clips };
    });
    expect(live.ticks).toBe(save.ticks + 200);
    expect(live.clips).toBeGreaterThan(save.clips);
    expect(await paints()).toBe(parked);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.clock.runFor(250);
    const resumed = await paints();
    await page.clock.runFor(500);
    expect(await paints()).toBeGreaterThan(resumed);
  });
}
