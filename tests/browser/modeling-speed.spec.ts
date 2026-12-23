import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { openGame } from './openGame';

const book = (page: Page) => page.getByRole('button', { name: /^Opening Book / });
const parallel = (page: Page) => page.getByRole('button', { name: /^Parallel Modeling / });

async function section(page: Page, name: 'Strategy' | 'Projects') {
  if (page.viewportSize()!.width < 768) await page.locator('#section-tab-' + name).click();
}

async function start(page: Page, width: number, yomi: number, file = '05-phase2-swarm') {
  const save = JSON.parse(readFileSync('dev-saves/' + file + '.json', 'utf8'));
  await page.setViewportSize({ width, height: width < 768 ? 640 : 840 });
  await page.addInitScript(state => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    if (!localStorage.getItem('upc_v2')) localStorage.setItem('upc_v2', JSON.stringify(state));
  }, { ...save, yomi, autoTourneyStatus: 0, randomState: 382,
    selectedStrategy: 'GREEDY', standardOps: 50_000, operations: 50_000, newTourneyCost: 16_000 });
  await openGame(page);
  await section(page, 'Strategy');
  await page.getByRole('button', { name: /^Run Tournament/ }).click();
}

async function advance(page: Page, ticks = 0) {
  return page.evaluate(async ticks => {
    const runtime = '/src/game/runtime.ts', loop = '/src/game/loop.ts';
    const { game } = await import(runtime);
    const { tick } = await import(loop);
    for (let i = 0; i < ticks; i++) tick(game.state);
    game.publish();
    const { currentTournament, yomi } = game.state;
    return { currentTournament, yomi };
  }, ticks);
}

for (const width of [320, 1280]) {
  test(`immediate modeling speed and the existing payoff survive a reload at ${width}px`, async ({ page }) => {
    await start(page, width, 60_000);
    const speed = page.locator('.modeling-speed');
    const before = await advance(page, 5400);
    expect(before.currentTournament.ticksRemaining).toBe(1000);
    await expect(speed).toContainText('1× · 10s left');
    const round = await page.locator('.tournament-ticks').getAttribute('aria-valuetext');
    await section(page, 'Projects');
    await expect(book(page)).toHaveAccessibleName(/10,000 Yomi/);
    await expect(parallel(page)).toHaveCount(0);
    await book(page).click();
    await expect(book(page)).toHaveCount(0);
    await section(page, 'Strategy');
    await expect(speed).toContainText('2× · 5s left');
    await expect(page.locator('.tournament-ticks')).toHaveAttribute('aria-valuetext', round!);
    expect(await advance(page)).toEqual({ currentTournament: before.currentTournament, yomi: 50_000 });
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!).state);
    expect(stored.projectFlags[223]).toBe(1);
    expect(stored.currentTournament).toEqual(before.currentTournament);
    await page.reload();
    await section(page, 'Strategy');
    await expect(speed).toContainText('2× · 5s left');
    expect((await advance(page, 100)).currentTournament.ticksRemaining).toBe(800);
    await section(page, 'Projects');
    await expect(parallel(page)).toHaveCount(0);
    for (const probesLaunched of [0, 1]) {
      await page.evaluate(async probesLaunched => {
        const path = '/src/game/runtime.ts';
        const { game } = await import(path);
        Object.assign(game.state, { spaceFlag: 1, probesLaunched });
        game.publish();
      }, probesLaunched);
      await expect(parallel(page)).toHaveCount(probesLaunched);
    }
    await expect(parallel(page)).toHaveAccessibleName(/50,000 Yomi/);
    await parallel(page).press('Enter');
    await expect(parallel(page)).toHaveCount(0);
    await section(page, 'Strategy');
    await expect(speed).toContainText('4× · 2s left');
    expect((await advance(page, 199)).yomi).toBe(0);
    expect((await advance(page, 1)).yomi).toBe(before.currentTournament.pendingYomi);
    await expect(page.locator('.tournament-standings')).toBeVisible();
    await expect(speed).not.toContainText('left');
    await expect(page.getByRole('button', { name: /Modeling speed/ })).toHaveCount(0);
  });
}

test('Projects updates affordability as a tournament finishes in the background', async ({ page }) => {
  await start(page, 390, 9999, '04-phase2-early');
  await section(page, 'Projects');
  await expect(book(page)).toBeDisabled();
  const paid = await advance(page, 6400);
  await expect(book(page)).toBeEnabled();
  await book(page).click();
  expect((await advance(page)).yomi).toBe(paid.yomi - 10_000);
  await expect(parallel(page)).toHaveCount(0);
});

test('the initial stage has no speed projects and an existing space run can buy both', async ({ page }) => {
  await start(page, 1280, 60_000, '03-phase1-late');
  await expect(page.locator('.modeling-speed')).toHaveCount(0);
  await expect(book(page)).toHaveCount(0);
  await expect(parallel(page)).toHaveCount(0);
  const space = readFileSync('dev-saves/06-phase3-space.json', 'utf8');
  await page.evaluate(save => localStorage.setItem('upc_v2', save), space);
  await page.reload();
  await expect(parallel(page)).toHaveCount(0);
  await book(page).click();
  await parallel(page).click();
  await expect(page.locator('.modeling-speed')).toContainText('4×');
  await expect(book(page)).toHaveCount(0);
  await expect(parallel(page)).toHaveCount(0);
});
