import { openGame } from './openGame';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { A } from '../../src/game/artifacts';
import { THEMES } from '../../src/browser/theme';

async function openComputing(page: Page) {
  const save = JSON.parse(readFileSync('dev-saves/03-phase1-late.json', 'utf8'));
  await page.addInitScript(state => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(state));
  }, { ...save, nextQchip: 2, qChips: [-.75, .25, 0, 0, 0, 0, 0, 0, 0, 0], operations: 2000, standardOps: 2000, tempOps: 0 });
  await openGame(page);
  const computing = page.getByRole('tab', { name: 'Computing', exact: true });
  if (page.viewportSize()!.width < 768) await computing.click();
  return page.locator('.section-card').filter({ has: page.getByRole('heading', { name: 'Quantum Computing' }) });
}

async function change(page: Page, state: Record<string, unknown>) {
  return page.evaluate(async update => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    Object.assign(game.state, update);
    game.publish();
    return game.state.standardOps;
  }, state);
}

test('compute potential follows the active artifacts and matches the next uncapped pulse', async ({ page }) => {
  const panel = await openComputing(page);
  const reading = panel.locator('.stat-value').last();
  await expect(reading).toHaveText('-180 ops');
  await change(page, { activeArtifacts: [A.EVERETTS_MIRROR, A.RECURSIVE_ARTHUR_MERLIN] });
  await expect(reading).toHaveText('+1,080 ops');
  const compute = panel.getByRole('button', { name: 'Quantum Compute' });
  await expect(compute).toHaveAccessibleDescription(/\+1,080 ops/);
  await compute.click();
  expect(await change(page, {})).toBe(3080);
  await change(page, { activeArtifacts: [A.RECURSIVE_ARTHUR_MERLIN] });
  await expect(reading).toHaveText('-1,080 ops');
  await compute.click();
  expect(await change(page, {})).toBe(2000);
});

test('motion preferences replace moving needles with signed readings without pausing the game', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const panel = await openComputing(page);
  const gamma = panel.getByRole('meter', { name: 'Photon channel' });
  await expect(panel.getByRole('meter')).toHaveCount(2);
  await expect(gamma).toHaveAttribute('aria-valuenow', '-0.75');
  await expect(panel.locator('.quantum-trace')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(panel.locator('.quantum-instrument svg')).toHaveCount(0);
  await expect(gamma).toContainText('-0.75');
  await change(page, { qChips: [.8, .25, 0, 0, 0, 0, 0, 0, 0, 0] });
  await expect(gamma).toContainText('+0.80');
  await expect(panel.locator('.stat-value').last()).toHaveText('+378 ops');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(panel.locator('.quantum-trace')).toBeVisible();
  await expect(gamma).toHaveAttribute('aria-valuenow', '0.8');
});

test('the capped preview includes the real temporary-operations penalty', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const panel = await openComputing(page);
  await page.locator('[data-header-actions]').click();
  await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption('amber');
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.fonts.ready);
  const compute = panel.getByRole('button', { name: 'Quantum Compute' });
  const size = () => compute.evaluate(el => [el.clientWidth, el.clientHeight]);
  const start = await size();
  await change(page, { nextQchip: 10, qChips: Array(10).fill(1), memory: 2, standardOps: 1980, tempOps: 100, operations: 2080 });
  await expect(compute).toHaveAccessibleDescription(/\+3,600 ops.*After cap \+600 ops/);
  expect(await size()).toEqual(start);
  await compute.click();
  const total = await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    return (await import(path)).game.state.operations;
  });
  expect(total).toBe(2680);
  expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('channel labels fit and stay legible even at negative amplitude in every theme', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const panel = await openComputing(page);
  for (const theme of THEMES) {
    await page.locator('[data-header-actions]').click();
    await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption(theme);
    await page.keyboard.press('Escape');
    const labels = panel.locator('.quantum-name');
    await expect(labels).toHaveCount(10);
    const result = await labels.evaluateAll(labels => {
      function luminance(color: string) {
        const [r, g, b] = color.match(/\d+/g)!.slice(0, 3).map(channel => Number(channel) / 255)
          .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
        return r * .2126 + g * .7152 + b * .0722;
      }
      return labels.every(label => {
        const instrument = label.closest('.quantum-instrument')!;
        const ink = luminance(getComputedStyle(label).color);
        const bg = luminance(getComputedStyle(instrument).backgroundColor);
        const contrast = (Math.max(ink, bg) + .05) / (Math.min(ink, bg) + .05);
        return contrast >= 4.5 && label.scrollWidth <= label.clientWidth &&
          getComputedStyle(label).opacity === '1' && getComputedStyle(label.parentElement!).opacity === '1';
      });
    });
    expect(result, theme).toBe(true);
  }
});
