import { openGame } from './openGame';
import { lot, showPortfolio } from './portfolio';
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

for (const [swarm, file] of [['drone', '05-phase2-swarm.json'], ['probe', '06-phase3-space.json']] as const) {
  for (const position of [40, 100, 160]) {
    test(`${swarm} balance track at ${position} on touch`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      await context.addInitScript(save => {
        Date.now = () => 1789200000000;
        window.setInterval = (() => 0) as unknown as typeof window.setInterval;
        localStorage.setItem('upc_v2', JSON.stringify(save));
      }, { ...JSON.parse(readFileSync(`dev-saves/${file}`, 'utf8')), sliderPos: position });
      const page = await context.newPage();
      await openGame(page);
      await page.getByRole('tab', { name: 'Computing', exact: true }).click();
      await expect(page.locator('.swarm-balance')).toHaveScreenshot(`${swarm}-balance-${position}-390.png`);
      await context.close();
    });
  }
}

test('the phone log shows one previous line and a two-line latest entry', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const save = JSON.parse(readFileSync('dev-saves/01-phase1-start.json', 'utf8'));
  await page.addInitScript(save => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(save));
  }, save);
  await openGame(page);
  await expect(page.locator('.console-open')).toBeVisible();
  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    game.state.readouts = [
      'Processor added, operations (or creativity) per sec increased',
      'Memory added, max operations increased',
      'This older line is outside the preview',
    ];
    game.publish();
  });
  await expect(page.locator('.console-preview .console-line').last()).toContainText('Processor added');
  await expect(page.locator('.console-open')).toHaveScreenshot('log-three-visual-lines-390.png');
});

for (const density of ['compact', 'comfortable']) {
  for (const [name, width, height, touch, file, section] of [
    ['phone-projects', 390, 844, true, '03-phase1-late.json', 'Projects'],
    ['tablet-landscape', 1280, 800, true, '06-phase3-space.json', null],
    ['tablet-portrait', 800, 1280, true, '06-phase3-space.json', null],
    ['tablet-4x3', 1024, 768, true, '05-phase2-swarm.json', null],
    ['desktop', 1440, 900, false, '06-phase3-space.json', null],
  ] as const) {
    test(`density ${density}: ${name}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
      await context.addInitScript(({ save, density }) => {
        Date.now = () => 1789200000000;
        Math.random = () => .5;
        window.setInterval = (() => 0) as unknown as typeof window.setInterval;
        localStorage.setItem('upc_v2', save);
        localStorage.setItem('paperclips.density', density);
      }, { save: readFileSync(join('dev-saves', file), 'utf8'), density });
      const page = await context.newPage();
      await openGame(page);
      if (section) await page.getByRole('tab', { name: section, exact: true }).click();
      await expect(page).toHaveScreenshot(`density-${density}-${name}.png`, { animations: 'disabled' });
      await context.close();
    });
  }
}

// Freeze gameplay, not the rendered interface, to compare the existing design.
for (const width of [1280, 390]) {
  for (const file of readdirSync('dev-saves').filter(name => name.endsWith('.json'))) {
    test(`${file} at ${width}px`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(({ save }) => {
        Date.now = () => 1789200000000;
        Math.random = () => 0.5;
        window.setInterval = (() => 0) as unknown as typeof window.setInterval;
        localStorage.setItem('upc_v2', save);
        localStorage.setItem('upc_v2_saved_at', String(Date.now()));
      }, { save: readFileSync(join('dev-saves', file), 'utf8') });
      await openGame(page);
      await expect(page.getByRole('button', { name: 'Save game', exact: true })).toBeVisible();
      await expect(page).toHaveScreenshot(`${file.replace('.json', '')}-${width}.png`, {
        fullPage: true, animations: 'disabled',
      });
      expect(errors).toEqual([]);
    });
  }
}

for (const [width, theme] of [[390, 'graphite'], [1280, 'paper']] as const) {
  test(`fleet receiver with active contacts in ${theme}`, async ({ page }) => {
    const save = JSON.parse(readFileSync(join('dev-saves', '07-phase3-endgame.json'), 'utf8'));
    await page.setViewportSize({ width, height: 820 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(({ save, theme }) => {
      Date.now = () => 1789200000000;
      window.setInterval = (() => 0) as unknown as typeof window.setInterval;
      localStorage.setItem('paperclips.theme', theme);
      localStorage.setItem('upc_v2', JSON.stringify(save));
    }, { save: { ...save, probeCount: 1e10, drifterCount: 2e9, probeHaz: 10, randomState: 123 }, theme });
    await openGame(page);
    if (width < 768) await page.getByRole('tab', { name: 'Fleet' }).click();
    await page.evaluate(async () => {
      const runtime = '/src/game/runtime.ts', loop = '/src/game/loop.ts';
      const { game } = await import(runtime);
      const { tick } = await import(loop);
      for (let i = 0; i < 165; i++) tick(game.state);
      game.publish();
    });
    const panel = page.locator('.section-card').filter({ has: page.locator('.combat-canvas') });
    await expect(panel).toContainText('Vitoria 1');
    await expect(panel).toHaveScreenshot(`receiver-${theme}.png`, { animations: 'disabled' });
  });
}

test.describe('touch section views', () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const section of ['Production', 'Computing']) {
    test(`bottom of the phone ${section} tab with two active qubits`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 720 });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      const save = JSON.parse(readFileSync('dev-saves/02-phase1-strategy.json', 'utf8'));
      await page.addInitScript(state => {
        Date.now = () => 1789200000000;
        window.setInterval = (() => 0) as unknown as typeof window.setInterval;
        localStorage.setItem('upc_v2', JSON.stringify(state));
      }, {
        ...save, clips: 55700000, trust: 28, nextTrust: 75025000, processors: 8, memory: 20, creativity: 5032,
        nextQchip: 2, qChips: [-.25, .619, ...Array(8).fill(0)], wire: 10200,
      });
      await openGame(page);
      await page.getByRole('tab', { name: section, exact: true }).tap();
      await page.evaluate(async () => {
        await document.fonts.ready;
        window.scrollTo(0, document.body.scrollHeight);
      });
      await expect(page.locator(section === 'Production' ? '.workshop' : '.quantum-instrument')).toBeInViewport({ ratio: 1 });
      await expect(page).toHaveScreenshot(`phone-${section.toLowerCase()}-375.png`, { animations: 'disabled' });
    });
  }

  for (const [file, section, width] of [
    ['03-phase1-late.json', 'Strategy', 390],
    ['05-phase2-swarm.json', 'Production', 390],
    ['06-phase3-space.json', 'Computing', 390],
    ['06-phase3-space.json', 'Projects', 390],
    ['06-phase3-space.json', 'Fleet', 390],
    ['06-phase3-space.json', 'Fleet', 320],
    ['07-phase3-endgame.json', 'Projects', 390],
  ] as const) {
    test(`${file} ${section} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(save => {
        Date.now = () => 1789200000000;
        Math.random = () => .5;
        window.setInterval = (() => 0) as unknown as typeof window.setInterval;
        localStorage.setItem('upc_v2', save);
      }, readFileSync(join('dev-saves', file), 'utf8'));
      await openGame(page);
      await page.getByRole('tab', { name: section, exact: true }).click();
      await expect(page).toHaveScreenshot(`${file.replace('.json', '')}-${section.toLowerCase()}-${width}.png`, {
        fullPage: true, animations: 'disabled',
      });
      if (section === 'Computing') {
        await page.getByRole('button', { name: 'Full history' }).click();
        await expect(page).toHaveScreenshot('log-sheet-390.png', { animations: 'disabled' });
      }
    });
  }
});

for (const [width, theme, symbol] of [[390, 'graphite', 'FENW'], [1280, 'paper', 'DBCE']] as const) {
  test(`company window for ${symbol} on a ${width}px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    const stocks = [
      lot('FENW', 710, 4260, 12, 8, 17, 12, 14, 15, 12, 11, 14, 12, 11, 15, 16, 13, 15, 18),
      lot('DBCE', 200, -1600, 12, 10, 9, 4),
      lot('FENW', 1, 0, 314),
    ];
    await showPortfolio(page, { stocks }, 'en', theme);
    if (width === 390) {
      const table = page.locator('.stock-table');
      await table.evaluate(el => el.scrollIntoView({ block: 'center' }));
      await expect(table).toHaveScreenshot('stock-holdings-390.png');
    }
    await page.locator('.stock-open').filter({ hasText: symbol }).first().click();
    const profile = page.locator('.stock-dialog');
    await expect(profile).toBeInViewport({ ratio: 1 });
    await expect(profile).toHaveScreenshot(`company-${symbol}-${width}.png`);
  });
}
