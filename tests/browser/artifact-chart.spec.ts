import { openGame } from './openGame';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { A, ARTIFACTS } from '../../src/game/artifacts';

async function openCollection(page: Page, width: number, height: number, theme = 'graphite') {
  const save = JSON.parse(readFileSync('dev-saves/03-phase1-late.json', 'utf8'));
  Object.assign(save, {
    prestigeU: 8, prestigeS: 8, randomState: 42,
    completedMapCells: ['1:1', '6:10', '9:9'], collectedArtifacts: ARTIFACTS.map(item => item.id),
    activeArtifacts: ARTIFACTS.slice(0, 5).map(item => item.id),
    usedRunArtifactTriggers: [A.MARTINGALES_DEMON], usedArtifactTriggers: [],
  });
  await page.setViewportSize({ width, height });
  await page.addInitScript(({ save, theme }) => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    if (!localStorage.getItem('upc_v2')) localStorage.setItem('upc_v2', JSON.stringify(save));
    localStorage.setItem('paperclips.theme', theme);
  }, { save, theme });
  await openGame(page);
  await page.getByRole('button', { name: 'Artifact map', exact: true }).click();
  await page.evaluate(() => document.fonts.ready);
  return page.getByRole('dialog', { name: 'Artifact map', exact: true });
}

async function selectedSquare(dialog: Locator, world: number, sim: number) {
  const square = dialog.getByRole('gridcell', { selected: true }).getByRole('button');
  await expect(square).toHaveAccessibleName(new RegExp(`^World ${world}, Simulation ${sim} ·`));
  await expect.poll(() => square.evaluate(el => {
    const button = el.getBoundingClientRect();
    const scroll = el.closest('.artifact-map-scroll')!;
    const ruler = scroll.querySelector('.map-corner')!.getBoundingClientRect();
    const box = scroll.getBoundingClientRect();
    return button.left >= ruler.right - 1 && button.top >= ruler.bottom - 1 &&
      button.right <= box.left + scroll.clientLeft + scroll.clientWidth + 1 &&
      button.bottom <= box.top + scroll.clientTop + scroll.clientHeight + 1 &&
      el.closest('dialog')!.scrollTop === 0;
  }), 'selection remains inside the map and clear of both rulers').toBe(true);
  return square;
}

test('move across the chart with one tab stop and inspect both artifacts through rotation', async ({ page }) => {
  const dialog = await openCollection(page, 320, 568);
  const grid = dialog.getByRole('grid');
  await expect(dialog.locator('.artifact-map-cell')).toHaveCount(0);
  const tab = dialog.getByRole('tab', { name: 'World map', exact: true });
  await tab.click();
  await expect(grid.getByRole('button')).toHaveCount(100);
  await expect(grid.locator('button[tabindex="0"]')).toHaveCount(1);
  const current = await selectedSquare(dialog, 9, 9);
  await expect(current).toHaveAttribute('aria-current', 'location');
  await expect(dialog.getByRole('button', { name: 'Warp', exact: true })).toHaveCount(0);
  await tab.focus();
  await page.keyboard.press('Tab');
  await expect(current).toBeFocused();
  await page.keyboard.press('Control+Home');
  await expect(await selectedSquare(dialog, 1, 1)).toBeFocused();
  await page.keyboard.press('Control+End');
  await expect(await selectedSquare(dialog, 10, 10)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(await selectedSquare(dialog, 10, 10)).toBeFocused();
  await expect(dialog.locator('.map-findings')).toContainText('Quark-Gluon Plasma Heart');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');
  for (const [width, height] of [[320, 568], [700, 320], [390, 280], [1280, 800], [390, 740]]) {
    await page.setViewportSize({ width, height });
    const dual = await selectedSquare(dialog, 6, 10);
    await expect(dual).toBeFocused();
    await expect(dual.locator('.artifact-cell-icon svg')).toHaveCount(2);
    const details = dialog.locator('.map-findings');
    await expect(details).toContainText("Huygens' Dutch Book");
    await expect(details).toContainText('Probe exploration +3');
    if (height === 280) {
      await expect(details).toHaveAttribute('tabindex', '0');
      await page.keyboard.press('Tab');
      await expect(dialog.getByRole('button', { name: /Center the map/ })).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(dialog.getByRole('button', { name: 'Warp', exact: true })).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(details).toBeFocused();
      await page.keyboard.press('End');
      await expect.poll(() => details.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
      await dual.focus();
    } else {
      await expect(details).toHaveAttribute('tabindex', '-1');
    }
    await expect(dialog.getByRole('button', { name: 'Warp', exact: true })).toHaveAccessibleDescription(/World 6, Sim 10/);
    await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeInViewport({ ratio: 1 });
  }
  await dialog.getByRole('button', { name: /Center the map/ }).click();
  await selectedSquare(dialog, 9, 9);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Artifact map', exact: true })).toBeFocused();
});

test('inspection is safe and a warp requires a separate confirmed action', async ({ page }) => {
  const dialog = await openCollection(page, 1280, 800);
  await dialog.getByRole('tab', { name: 'World map' }).click();
  const checkpoints = () => page.evaluate(() => [localStorage.getItem('upc_v2'), localStorage.getItem('upc_v2_backup')]);
  const before = await checkpoints();
  const prompts: string[] = [];
  page.on('dialog', async prompt => {
    prompts.push(prompt.message());
    if (prompts.length === 2) await prompt.accept();
    else await prompt.dismiss();
  });
  const warp = dialog.getByRole('button', { name: 'Warp', exact: true });
  await dialog.getByRole('button', { name: /^World 10, Simulation 10 / }).click();
  await selectedSquare(dialog, 10, 10);
  await expect(warp).toHaveCount(0);
  await dialog.getByRole('button', { name: /^World 6, Simulation 10 / }).click();
  await selectedSquare(dialog, 6, 10);
  expect(prompts).toEqual([]);
  await warp.click();
  expect(prompts).toEqual(['Warp to World 6, Simulation 10? Current run progress will reset.']);
  await expect(dialog).toBeVisible();
  expect(await checkpoints()).toEqual(before);
  await warp.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('[data-header-actions]')).toBeFocused();
  const [primary, backup] = await checkpoints();
  const { state } = JSON.parse(primary!);
  expect(state).toMatchObject({ clips: 0, prestigeU: 5, prestigeS: 9, completedMapCells: ['1:1', '6:10', '9:9'] });
  expect(state.collectedArtifacts).toHaveLength(32);
  expect(backup).toBe(before[0]);
  await page.reload();
  await page.getByRole('button', { name: 'Artifact map', exact: true }).click();
  await expect(dialog.locator('.artifact-location')).toContainText('World 6, Sim 10');
});

test.describe('artifact search with a Turkish browser and an English game', () => {
  test.use({ locale: 'tr-TR' });

  test('artifact search respects the game language and Escape clears only the query first', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('paperclips.locale', 'en'));
    const dialog = await openCollection(page, 390, 740);
    const filter = dialog.getByRole('searchbox', { name: 'Filter artifacts' });
    const items = dialog.locator('.artifact-item');
    for (const query of ['SUPERLUMINOUS', ' Ｓｕｐｅｒｌｕｍｉｎｏｕｓ ']) {
      await filter.fill(query);
      await expect(items).toHaveCount(1);
      await expect(items).toHaveAccessibleName('Superluminous Supernova');
    }
    const active = dialog.getByRole('button', { name: 'Active', exact: true });
    await active.click();
    await expect(items).toHaveCount(0);
    await filter.focus();
    await filter.dispatchEvent('keydown', { key: 'Escape', isComposing: true });
    await expect(filter).toHaveValue(/Ｓｕｐｅｒ/);
    await filter.press('Escape');
    await expect(filter).toHaveValue('');
    await expect(filter).toBeFocused();
    await expect(active).toHaveAttribute('aria-pressed', 'true');
    await expect(items).toHaveCount(5);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Artifact map', exact: true })).toBeFocused();
  });
});

test('capacity, named controls, one-use bonuses and filter focus stay in sync', async ({ page }) => {
  const dialog = await openCollection(page, 390, 740);
  const active = dialog.getByRole('button', { name: 'Active', exact: true });
  const bonus = dialog.getByRole('group', { name: 'Superluminous Supernova' }).getByRole('button', { name: /^(Use|On)$/ });
  await expect(bonus).toBeDisabled();
  await expect(bonus).toHaveAccessibleDescription(/Superluminous Supernova.*free a slot/);
  await active.click();
  await expect(active).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.locator('.artifact-item')).toHaveCount(5);
  const used = dialog.getByRole('group', { name: "Martingale's Demon" }).getByRole('button', { name: 'On', exact: true });
  await expect(used).toHaveAccessibleDescription(/First deposit doubled.*Used this run.*Deactivate artifact/);
  await used.press('Enter');
  await expect(active).toBeFocused();
  await expect(dialog.locator('.artifact-item')).toHaveCount(4);
  await active.press('Space');
  const filter = dialog.getByRole('searchbox');
  await filter.fill('superluminous');
  await expect(bonus).toBeEnabled();
  await bonus.click();
  await expect(bonus).toHaveAttribute('aria-pressed', 'true');
  await expect(bonus).toHaveAccessibleDescription(/Used this run/);
  await dialog.getByRole('tab', { name: 'World map' }).click();
  await dialog.getByRole('tab', { name: 'Artifacts (32)' }).click();
  await expect(filter).toHaveValue('superluminous');
  await expect(bonus).toHaveAttribute('aria-pressed', 'true');
});

test('inspect from the collection and the suggested stop without changing either save', async ({ page }) => {
  const dialog = await openCollection(page, 390, 740);
  const checkpoints = () => page.evaluate(() => [localStorage.getItem('upc_v2'), localStorage.getItem('upc_v2_backup')]);
  const before = await checkpoints();
  const drawings = dialog.locator('.artifact-list .artifact-art');
  await expect(drawings).toHaveCount(ARTIFACTS.length);
  expect(await drawings.evaluateAll(nodes => new Set(nodes.map(el => el.innerHTML)).size)).toBe(ARTIFACTS.length);
  const inspect = dialog.getByRole('button', { name: 'Inspect Superluminous Supernova' });
  await inspect.click();
  const preview = page.getByRole('dialog', { name: 'Superluminous Supernova' });
  await expect(preview).toContainText('World 4, Sim 3');
  await expect(preview).toContainText('First activation each run doubles creativity');
  await expect(preview.locator('.artifact-art')).toHaveAttribute('data-artifact', A.SUPERLUMINOUS_SUPERNOVA);
  await expect(preview.getByRole('button')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(inspect).toBeFocused();
  await dialog.getByRole('tab', { name: 'World map' }).click();
  const next = dialog.getByRole('button', { name: /Next stop/ });
  await expect(next).toContainText('The Universe Above ×2');
  await expect(next).toContainText('The Universe Behind');
  await next.click();
  await expect(await selectedSquare(dialog, 8, 7)).toHaveAttribute('data-stop', '1');
  await expect(dialog.locator('[data-stop="29"]')).toHaveAccessibleName(/World 10, Simulation 10/);
  const beacon = dialog.getByRole('button', { name: /Inspect Battle Beacon/ });
  await beacon.click();
  await expect(page.locator('.artifact-preview')).toContainText('Probe combat +3');
  await page.goBack();
  await expect(beacon).toBeFocused();
  await expect(dialog.locator('.artifact-location')).toContainText('World 9, Sim 9');
  expect(await checkpoints()).toEqual(before);
});

test('the chart and Projects recommend the same exit and stop recommending exits on the final square', async ({ page }) => {
  const dialog = await openCollection(page, 1280, 800);
  await dialog.getByRole('tab', { name: 'World map' }).click();
  await expect(dialog.locator('.map-next')).toContainText('The Universe Above');
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  const move = (level: number) => page.evaluate(async level => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    Object.assign(game.state, {
      prestigeU: level, prestigeS: level, activeProjectIds: [200, 201, 202, 203], hiddenProjectIds: [],
      projectsFlag: 1, creativity: 0, projectFlags: { 147: 1 },
    });
    game.publish();
  }, level);
  await move(8);
  await expect(page.locator('.project-route')).toHaveCount(1);
  await expect(page.locator('[data-reveal-id="project:203"]')).toHaveAccessibleName(
    /The Universe Above.*Artifact route toward World 8, Sim 7/);
  await move(9);
  await expect(page.locator('.project-route')).toHaveCount(0);
  await page.getByRole('button', { name: 'Artifact map', exact: true }).click();
  await dialog.getByRole('tab', { name: 'World map' }).click();
  await expect(dialog.locator('.map-next, .artifact-path-guide')).toHaveCount(0);
  await expect(dialog.locator('.map-final')).toContainText('Warping resets this run.');
});

for (const theme of ['graphite', 'paper', 'amber', 'blueprint', 'phosphor']) {
  test(`map markers are legible on the ${theme} chart`, async ({ page }) => {
    const dialog = await openCollection(page, 390, 740, theme);
    await dialog.getByRole('tab', { name: 'World map' }).click();
    const contrast = await dialog.locator('.artifact-map-cell:has(.artifact-cell-icon)').evaluateAll(cells => {
      function luminance(color: string) {
        const values = color.match(/[\d.]+/g)!.slice(0, 3).map(Number)
          .map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
        return values[0] * .2126 + values[1] * .7152 + values[2] * .0722;
      }
      return cells.map(cell => {
        const foreground = luminance(getComputedStyle(cell.querySelector('.artifact-cell-icon')!).color);
        const background = luminance(getComputedStyle(cell).backgroundColor);
        return (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
      });
    });
    expect(contrast).toHaveLength(31);
    expect(Math.min(...contrast)).toBeGreaterThanOrEqual(4.5);
  });
}
