import { openGame } from './openGame';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { ARTIFACTS } from '../../src/game/artifacts';
import { makeInitialState } from '../../src/game/state';

test.describe('independent browser and game locales', () => {
  test.use({ locale: 'de-DE', viewport: { width: 1280, height: 720 } });

  test('English prices and the supply log use the same separators on a German device', async ({ page }) => {
    await page.addInitScript(state => {
      Date.now = () => 1789200000000;
      window.setInterval = (() => 0) as unknown as typeof window.setInterval;
      localStorage.setItem('paperclips.locale', 'en');
      localStorage.setItem('upc_v2', JSON.stringify(state));
    }, {
      ...makeInitialState(), clips: 999_999, wireSupply: 1001, wirePurchase: 1,
      projectsFlag: 1, compFlag: 1, memory: 10, operations: 5000, standardOps: 5000,
      activeProjectIds: [7, 51, 133], projectFlags: { 50: 1 },
    });
    await openGame(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.header-clip-number')).toHaveText('1.0 million');
    const project = (id: number) => page.locator(`[data-reveal-id="project:${id}"]`);
    await expect(project(51).locator('.project-btn-price')).toHaveText('(10,000 ops)');
    await expect(project(133).locator('.project-btn-price')).toHaveText('(50,000 creat, 20,000 yomi)');
    await project(7).getByRole('button').click();
    await expect(page.locator('.console-preview')).toContainText('1,501.5 supply from every spool');
  });
});

for (const density of ['auto', 'compact', 'comfortable'] as const) {
  test.describe(density, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(value => localStorage.setItem('paperclips.density', value), density);
    });

async function load(page: Page, file: string, locale = 'en-XA') {
  await page.addInitScript(({ save, locale }) => {
    Date.now = () => 1789200000000;
    Math.random = () => .5;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    if (!localStorage.getItem('upc_v2')) localStorage.setItem('upc_v2', save);
    if (!localStorage.getItem('paperclips.locale')) localStorage.setItem('paperclips.locale', locale);
  }, { save: readFileSync(`dev-saves/${file}`, 'utf8'), locale });
  await openGame(page);
  await expect(page.locator('.app-body')).toBeVisible();
}
async function saved(page: Page) {
  return page.evaluate(async () => {
    const runtime = '/src/game/runtime.ts', codec = '/src/game/saveCodec.ts';
    return (await import(codec)).serializeSave((await import(runtime)).game.state, 123);
  });
}
async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const clipped = await page.locator('.section-card:visible, .section-tabs:visible, .game-dialog[open]').evaluateAll(elements =>
    elements.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.textContent?.slice(0, 150)));
  expect(clipped).toEqual([]);
}

for (const width of [320, 390, 768, 1280]) {
  for (const file of readdirSync('dev-saves').filter(file => file.endsWith('.json'))) {
    test(`expanded text: ${file} at ${width}px`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.setViewportSize({ width, height: 900 });
      await load(page, file);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-XA');
      const before = await saved(page);
      await noOverflow(page);
      for (const tab of await page.locator('.section-tabs [role="tab"]').all()) {
        await tab.click();
        await noOverflow(page);
      }
      await page.locator('.console-open').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await noOverflow(page);
      await page.keyboard.press('Escape');
      expect(await saved(page)).toBe(before);
      expect(errors).toEqual([]);
    });
  }
}

for (const [file, width] of [
  ['01-phase1-start.json', 320], ['05-phase2-swarm.json', 390], ['06-phase3-space.json', 320],
  ['07-phase3-endgame.json', 1280],
] as const) {
  test(`Simplified Chinese preserves the running save in ${file} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await load(page, file, 'en');
    const before = await saved(page);
    await page.getByRole('button', { name: 'More actions' }).click();
    const menu = page.locator('.language-setting select');
    await menu.selectOption('zh-Hans');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
    await expect(page).toHaveTitle('宇宙回形针');
    await expect(page.getByRole('link', { name: '隐私政策' })).toHaveAttribute('href', '/privacy.zh-Hans.html');
    await expect(page.getByRole('link', { name: 'CLOT-LIU' })).toHaveAttribute('href',
      'https://github.com/CLOT-LIU/paperclips/commit/22de9bb8b467b85f19451a51870e86cec9917146');
    await page.keyboard.press('Escape');
    await noOverflow(page);
    for (const tab of await page.locator('.section-tabs [role="tab"]').all()) {
      await tab.click();
      await noOverflow(page);
    }
    await page.getByRole('button', { name: '更多操作' }).click();
    await menu.selectOption('en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle('Universal Paperclips');
    await expect(page.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy.html');
    expect(await saved(page)).toBe(before);
  });
}

test('language selection persists without resetting navigation, logs, or game state', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await load(page, '06-phase3-space.json', 'en');
  await page.getByRole('tab', { name: 'Projects', exact: true }).click();
  const before = await saved(page);
  const englishLog = await page.locator('.console-preview').innerText();
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('combobox', { name: 'Choose language' }).selectOption('en-XA');
  await page.keyboard.press('Escape');
  await expect(page.locator('#section-tab-Projects')).toHaveAttribute('aria-selected', 'true');
  expect(await page.locator('.console-preview').innerText()).not.toBe(englishLog);
  expect(await saved(page)).toBe(before);
  await page.locator('.console-open').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.console-open')).toBeFocused();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-XA');
  expect(await page.evaluate(() => localStorage.getItem('paperclips.locale'))).toBe('en-XA');
  // Switching back also retranslates messages emitted before the switch.
  await page.locator('[data-header-actions]').click();
  await page.locator('.language-setting select').selectOption('en');
  await page.keyboard.press('Escape');
  expect(await page.locator('.console-preview').innerText()).toBe(englishLog);
});

test('a translated strategy label still submits the canonical strategy ID', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await load(page, '03-phase1-late.json');
  await page.locator('#section-tab-Strategy').click();
  const select = page.locator('.strat-select').first();
  await select.selectOption('GREEDY');
  expect(JSON.parse(await saved(page)).state.selectedStrategy).toBe('GREEDY');
  await page.locator('.game-panel-slot[data-section="Strategy"] .btn').first().click();
  const state = JSON.parse(await saved(page)).state;
  expect(state.currentTournament.stratH).toBe('GREEDY');
  expect(state.currentTournament.ticksRemaining).toBeGreaterThan(0);
});

test('unknown or unavailable locale preferences fall back to English', async ({ page }) => {
  await load(page, '01-phase1-start.json', 'missing-language');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('button', { name: 'Make Paperclip' })).toBeVisible();
});

for (const width of [320, 390]) {
  test(`expanded artifact collection and menu stay usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await load(page, '06-phase3-space.json');
    await page.evaluate(async ids => {
      const path = '/src/game/runtime.ts';
      const { game } = await import(path);
      game.act((state: { collectedArtifacts: string[] }) => { state.collectedArtifacts = ids; });
    }, ARTIFACTS.map(a => a.id));
    await page.locator('.app-header-right .btn').filter({ has: page.locator('svg.lucide-map') }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('.artifact-item')).toHaveCount(32);
    await dialog.locator('.artifact-item').last().scrollIntoViewIfNeeded();
    await noOverflow(page);
    const last = (await dialog.locator('.artifact-item').last().boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(700);
    const clipped = await dialog.locator('.artifact-item').evaluateAll(items => items.filter(el => el.scrollWidth > el.clientWidth + 1).length);
    expect(clipped).toBe(0);
    await page.keyboard.press('Escape');
    await page.locator('[data-header-actions]').click();
    await page.locator('.language-setting select').scrollIntoViewIfNeeded();
    const picker = (await page.locator('.language-setting select').boundingBox())!;
    expect(picker.y + picker.height).toBeLessThanOrEqual(700);
  });
}

  });
}
