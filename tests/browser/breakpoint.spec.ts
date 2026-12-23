import { openGame } from './openGame';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('a short phone panel stays stable at the tablet breakpoint', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.addInitScript(save => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', save);
  }, readFileSync('dev-saves/01-phase1-start.json', 'utf8'));
  await openGame(page);
  await page.getByRole('tab', { name: 'Computing' }).click();
  await page.setViewportSize({ width: 768, height: 800 });
  const layouts = await page.evaluate(async () => {
    const frames = [];
    for (let i = 0; i < 16; i++) {
      await new Promise(requestAnimationFrame);
      frames.push({
        mobile: matchMedia('(max-width: 767px)').matches,
        tabs: !!document.querySelector('[role=tablist]'),
      });
    }
    return frames.slice(-8);
  });
  for (const frame of layouts) {
    expect(frame.tabs).toBe(frame.mobile);
    expect(frame).toEqual(layouts[0]);
  }
  await page.getByRole('button', { name: 'Full history' }).click();
  await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveCSS('overflow-y', 'scroll');
});

async function openStage(page: Page, file: string, width: number) {
  await page.setViewportSize({ width, height: 660 });
  await page.addInitScript(save => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', save);
  }, readFileSync(`dev-saves/${file}`, 'utf8'));
  await openGame(page);
  await expect(page.locator('.app-body')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

for (const [file, name] of [
  ['02-phase1-strategy.json', 'Investments'],
  ['05-phase2-swarm.json', 'Power'],
]) {
  test(`${name} stays under production on tablets as tournaments and projects change`, async ({ page }) => {
    await openStage(page, file, 810);
    const grid = page.locator('.app-body');
    const panel = grid.locator('.section-card').filter({ has: page.getByRole('heading', { name, exact: true }) });
    await expect(panel).toBeVisible();
    const alignment = () => panel.evaluate(card => {
      const grid = card.closest('main')!;
      const left = grid.querySelector('.col-left')!.getBoundingClientRect();
      const center = grid.querySelector('.col-center')!.getBoundingClientRect();
      const strategy = grid.querySelector('.col-right')!.getBoundingClientRect();
      const target = card.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(grid).rowGap);
      return {
        underProduction: Math.abs(target.left - left.left) < 1 && Math.abs(target.top - left.bottom - gap) < 1,
        underStrategy: Math.abs(target.left - strategy.left) < 1 && Math.abs(target.top - strategy.bottom - gap) < 1,
        stacked: Math.abs(strategy.top - center.bottom - gap) < 1,
      };
    });
    await expect.poll(alignment).toMatchObject({ underProduction: true, stacked: true });
    await page.getByRole('button', { name: /Run Tournament/ }).click();
    await expect(page.locator('.strategy-queue')).toBeVisible();
    await expect.poll(alignment).toMatchObject({ underProduction: true, stacked: true });
    await page.evaluate(async () => {
      const path = '/src/game/runtime.ts';
      const { game } = await import(path);
      Object.assign(game.state, { qFlag: 0, swarmFlag: 0, projectsFlag: 0 });
      game.publish();
    });
    await expect(grid.locator('.col-center .section-card')).toHaveCount(1);
    await expect.poll(alignment).toMatchObject({ underProduction: true, stacked: true });
    await page.setViewportSize({ width: 1150, height: 660 });
    await expect.poll(alignment).toMatchObject({ underStrategy: true });
  });
}

for (const [file, selector, section] of [
  ['03-phase1-late.json', '.investment-risk-select', 'Strategy'],
  ['05-phase2-swarm.json', '.swarm-balance-slider', 'Computing'],
  ['05-phase2-swarm.json', '[aria-label="Build battery"]', 'Production'],
]) {
  test(`keyboard focus follows ${section} through all column counts`, async ({ page }) => {
    await openStage(page, file, 1150);
    const control = page.locator(selector);
    await control.focus();
    for (const width of [810, 390, 1150, 390]) {
      await page.setViewportSize({ width, height: 550 });
      if (width === 390) {
        await expect(page.getByRole('tab', { name: section, exact: true })).toHaveAttribute('aria-selected', 'true');
      } else {
        await expect(page.getByRole('tablist')).toHaveCount(0);
      }
      await expect(control).toBeFocused();
      await expect.poll(() => control.evaluate(el => {
        const { top, bottom } = el.getBoundingClientRect();
        return top >= document.querySelector('header')!.getBoundingClientRect().bottom &&
          bottom <= (document.querySelector('.section-tabs')?.getBoundingClientRect().top ?? innerHeight);
      })).toBe(true);
    }
  });
}
