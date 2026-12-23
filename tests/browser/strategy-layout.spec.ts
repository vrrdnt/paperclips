import { openGame } from './openGame';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { THEMES } from '../../src/browser/theme';

async function load(page: Page, theme: string, locale = 'en') {
  await page.addInitScript(({ save, theme, locale }) => {
    Date.now = () => 1789200000000;
    Math.random = () => .5;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', save);
    localStorage.setItem('paperclips.theme', theme);
    localStorage.setItem('paperclips.locale', locale);
  }, { save: readFileSync('dev-saves/03-phase1-late.json', 'utf8'), theme, locale });
  await openGame(page);
  await expect(page.locator('.app-body')).toBeVisible();
  if (await page.locator('#section-tab-Strategy').isVisible()) await page.locator('#section-tab-Strategy').click();
  await page.evaluate(async () => {
    const runtime = '/src/game/runtime.ts', actions = '/src/game/actions.ts';
    const { game } = await import(runtime);
    game.act((await import(actions)).runTourney, 'RANDOM');
  });
  await expect(page.locator('.payoff-grid')).toBeVisible();
}

async function choices(page: Page, names: string[]) {
  await page.evaluate(async names => {
    const runtime = '/src/game/runtime.ts';
    const { game } = await import(runtime);
    game.state.currentTournament.choiceNames = names;
    game.publish();
  }, names);
}

async function intactWords(page: Page) {
  const split = await page.locator('.payoff-grid th').evaluateAll(headings => headings.flatMap(heading => {
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    const texts: Node[] = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    return texts.flatMap(text => [...text.textContent!.matchAll(/\S+/g)].flatMap(match => {
      const range = document.createRange();
      range.setStart(text, match.index!);
      range.setEnd(text, match.index! + match[0].length);
      const rows = new Set([...range.getClientRects()].map(rect => Math.round(rect.top)));
      return rows.size > 1 ? [match[0]] : [];
    }));
  }));
  expect(split).toEqual([]);
}

for (const theme of THEMES) {
  for (const width of [320, 390, 768, 1000, 1280]) {
    test(`payoff labels remain intact: ${theme} at ${width}px across densities`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await load(page, theme);
      for (const density of ['auto', 'compact', 'comfortable']) {
        await page.evaluate(async density => {
          const path = '/src/browser/density.ts';
          (await import(path)).setDensity(density);
        }, density);
        for (const pair of [['lead', 'follow'], ['discrete', 'continuous'], ['raise_price', 'lower_price'], ['cooperate', 'defect']]) {
          await choices(page, pair);
          await intactWords(page);
          const bounds = await page.locator('.payoff-grid-scroll').evaluate(el => ({ content: el.scrollWidth, viewport: el.clientWidth }));
          expect(bounds.content).toBeLessThanOrEqual(bounds.viewport + 1);
          await expect(page.locator('.payoff-grid tbody td')).toHaveCount(4);
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}

test('long translated payoff labels stay intact and the matrix can scroll with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await load(page, 'phosphor', 'en-XA');
  await choices(page, ['discrete', 'continuous']);
  await intactWords(page);
  const matrix = page.locator('.payoff-grid-scroll');
  expect(await matrix.evaluate(el => el.scrollWidth)).toBeGreaterThan(await matrix.evaluate(el => el.clientWidth));
  await matrix.focus();
  await page.keyboard.press('ArrowRight');
  await expect(matrix).toHaveCSS('outline-style', 'solid');
  await expect.poll(() => matrix.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

async function advance(page: Page, ticks: number) {
  return page.evaluate(async ticks => {
    const runtime = '/src/game/runtime.ts', loop = '/src/game/loop.ts';
    const { game } = await import(runtime);
    const { tick } = await import(loop);
    for (let i = 0; i < ticks; i++) tick(game.state);
    game.publish();
    const { currentTournament, yomi, tourneyCount } = game.state;
    return { tournament: currentTournament, yomi, tourneyCount };
  }, ticks);
}

test('the next pick cannot rewrite a running or completed scorecard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await load(page, 'graphite');
  const picker = page.getByRole('combobox', { name: 'Tournament strategy' });
  const results = page.getByRole('list', { name: 'Tournament scores' });
  const progress = page.getByRole('progressbar', { name: 'Tournament progress' });
  const entry = page.locator('.tournament-entry');
  const first = await advance(page, 0);
  expect(first.tournament.stratH).toBe('RANDOM');
  await picker.selectOption('GREEDY');
  await expect(picker).toHaveValue('GREEDY');
  await expect(picker).toHaveAccessibleDescription(/next tournament/i);
  await expect(entry).toHaveText('Your pick · RANDOM');
  await expect(results).toHaveCount(0);
  await expect(progress).toHaveAttribute('aria-valuenow', '1');
  await expect(progress).toHaveAttribute('aria-valuemax', '64');
  await expect(progress).toHaveAttribute('aria-valuetext', 'Round 1 / 64 — RANDOM vs RANDOM');
  await advance(page, 799);
  await expect(progress).toHaveAttribute('aria-valuetext', 'Round 8 / 64 — RANDOM vs BEAT LAST');
  await advance(page, 1);
  await expect(progress).toHaveAttribute('aria-valuetext', 'Round 9 / 64 — A100 vs A100');
  await page.getByRole('tab', { name: 'Production' }).click();
  const last = await advance(page, 5599);
  await page.getByRole('tab', { name: 'Strategy' }).click();
  await expect(progress).toHaveAttribute('aria-valuetext', 'Round 64 / 64 — BEAT LAST vs RANDOM');
  await expect(results).toHaveCount(0);
  expect(last.yomi).toBe(first.yomi);
  const finished = await advance(page, 1);
  expect(finished.yomi).toBe(first.yomi + first.tournament.pendingYomi);
  await expect(progress).toHaveCount(0);
  await expect(results.getByRole('listitem')).toHaveCount(8);
  expect(await results.locator('.tournament-points').evaluateAll(scores => scores.every(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length === 1 && el.scrollWidth <= el.clientWidth + 1;
  }))).toBe(true);
  const played = results.locator('[data-played]');
  await expect(played).toContainText('RANDOM');
  await expect(played).toContainText('Your pick');
  await expect(page.getByText('Auto in 3s', { exact: true })).toBeVisible();
  await picker.selectOption('B100');
  await expect(played).toContainText('RANDOM');
  await advance(page, 200);
  await expect(page.getByText('Auto in 1s', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Auto ON' }).click();
  await expect(page.getByText('Auto in 1s', { exact: true })).toHaveCount(0);
  expect((await advance(page, 300)).tourneyCount).toBe(first.tourneyCount);
  await page.getByRole('button', { name: 'Auto OFF' }).click();
  const next = await advance(page, 100);
  expect(next.tourneyCount).toBe(first.tourneyCount + 1);
  expect(next.tournament.stratH).toBe('B100');
  await expect(entry).toHaveText('Your pick · B100');
  await expect(results).toHaveCount(0);
});

test('the first save format keeps fractional scores and never pays an old tournament again', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const save = {
    ...JSON.parse(readFileSync('dev-saves/03-phase1-late.json', 'utf8')),
    strategies: ['RANDOM', 'GREEDY'], autoTourneyFlag: 0, yomi: 808,
    currentTournament: {
      stratH: 'RANDOM', stratV: 'GREEDY', payoff: [[4, 7], [0, 2]], results: ['GREEDY: 55.0', 'RANDOM: 32.5'],
    },
  };
  await page.addInitScript(save => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    if (!localStorage.getItem('upc_v2')) localStorage.setItem('upc_v2', JSON.stringify(save));
  }, save);
  await openGame(page);
  for (const pass of ['legacy', 'versioned']) {
    if (pass === 'versioned') await page.reload();
    await page.locator('#section-tab-Strategy').click();
    const table = page.getByRole('table', { name: 'Tournament payoff matrix' });
    await expect(table.getByRole('columnheader')).toHaveText(['A', 'B']);
    await expect(page.locator('.tournament-points')).toHaveText(['55.0', '32.5']);
    await expect(page.locator('[data-played]')).toContainText('RANDOM');
    expect((await advance(page, 500)).yomi).toBe(808);
    await page.getByRole('button', { name: 'Save game', exact: true }).click();
  }
});

test('a completed tournament reports missing operations instead of promising an automatic start', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await load(page, 'paper');
  await advance(page, 6400);
  await page.evaluate(async () => {
    const runtime = '/src/game/runtime.ts';
    const { game } = await import(runtime);
    game.state.operations = game.state.newTourneyCost - 375;
    game.publish();
  });
  await expect(page.getByText('Auto needs 375 more ops', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Run Tournament/ })).toBeDisabled();
  await expect(page.getByText(/Auto in \d+s/)).toHaveCount(0);
});

test('payoff cells name the row and column scores and never announce decorative motion', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await load(page, 'blueprint');
  await choices(page, ['discrete', 'continuous']);
  const table = page.getByRole('table', { name: 'Tournament payoff matrix' });
  const cells = table.locator('tbody td');
  const { tournament } = await advance(page, 0);
  for (let i = 0; i < 4; i++) {
    const row = Math.floor(i / 2), column = i % 2;
    const a = tournament.payoff[row][column], b = tournament.payoff[column][row];
    await expect(cells.nth(i)).toHaveAccessibleName(`Row ${a}, column ${b}`);
  }
  await expect(table.locator('[aria-live]')).toHaveCount(0);
  await expect(table.locator('[data-highlighted]')).toHaveCount(1);
  await page.getByRole('tab', { name: 'Computing' }).click();
  await expect(page.locator('.payoff-grid [data-highlighted]')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Strategy' }).click();
  await expect(table.locator('[data-highlighted]')).toHaveCount(1);
});

for (const [theme, width, a, b] of [
  ['blueprint', 390, 'lead', 'follow'],
  ['phosphor', 320, 'discrete', 'continuous'],
  ['paper', 1000, 'raise_price', 'lower_price'],
] as const) {
  test(`payoff layout screenshot: ${theme} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await load(page, theme);
    await choices(page, [a, b]);
    const panel = page.locator('.section-card').filter({ has: page.locator('.payoff-grid') });
    await expect(panel).toHaveScreenshot(`${theme}-payoff-${width}.png`);
  });
}
