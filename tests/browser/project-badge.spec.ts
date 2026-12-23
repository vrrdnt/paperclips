import { openGame } from './openGame';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { makeInitialState } from '../../src/game/state';
import { ALL_PROJECTS } from '../../src/game/projects';

async function change(page: Page, values: Record<string, unknown>) {
  await page.evaluate(async values => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    Object.assign(game.state, values);
    game.publish();
  }, values);
}

const fixture = {
  ...makeInitialState(), projectsFlag: 1, compFlag: 1, activeProjectIds: [1],
  hiddenProjectIds: ALL_PROJECTS.filter(p => ![1, 7].includes(p.id)).map(p => p.id),
};

test('Beg for More Wire and its badge follow a shortage even with a stale saved offer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(save => {
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(save));
  }, { ...fixture, activeProjectIds: [1, 2], hiddenProjectIds: [], funds: 0, wire: 1 });
  await openGame(page);
  const tab = page.getByRole('tab', { name: 'Projects', exact: true });
  await tab.click();
  const offer = page.getByRole('button', { name: /Beg for More Wire/ });
  await expect(offer).toHaveCount(0);
  await change(page, { wire: 0, activeProjectIds: [1, 2] });
  await expect(offer).toBeEnabled();
  await expect(tab.locator('.project-tab-badge')).toHaveText('2');
  await change(page, { funds: 20 });
  await expect(offer).toHaveCount(0);
  await expect(tab.locator('.project-tab-badge')).toHaveText('1');
});

for (const density of ['auto', 'compact', 'comfortable']) {
  test(`project badge tracks new and purchasable projects independently: ${density}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(({ fixture, density }) => {
      Date.now = () => 1789200000000;
      window.setInterval = (() => 0) as unknown as typeof window.setInterval;
      localStorage.setItem('upc_v2', JSON.stringify(fixture));
      localStorage.setItem('paperclips.density', density);
    }, { fixture, density });
    await openGame(page);
    const tab = page.getByRole('tab', { name: 'Projects', exact: true });
    const badge = tab.locator('.project-tab-badge');
    const nav = page.getByRole('tablist');
    await expect(badge).toHaveText('1');
    await expect(tab).toHaveAccessibleDescription('Available: 1. Purchasable: 0. New: 0.');
    const navHeight = (await nav.boundingBox())!.height;
    if (density === 'auto') await expect(nav).toHaveScreenshot('projects-badge-neutral.png');

    await change(page, { activeProjectIds: [1, 7] });
    await expect(badge).toHaveText('2');
    await expect(badge).toHaveClass(/has-new/);
    await expect(badge).not.toHaveClass(/is-purchasable/);
    await expect(tab).toHaveAccessibleDescription('Available: 2. Purchasable: 0. New: 1.');
    if (density === 'auto') await expect(nav).toHaveScreenshot('projects-badge-new.png');

    await change(page, { operations: 2000, standardOps: 2000 });
    await expect(badge).toHaveClass(/is-purchasable/);
    await expect(badge).toHaveClass(/has-new/);
    await expect(tab).toHaveAccessibleDescription('Available: 2. Purchasable: 2. New: 1.');
    if (density === 'auto') await expect(nav).toHaveScreenshot('projects-badge-new-purchasable.png');
    await tab.click();
    await expect(badge).not.toHaveClass(/has-new/);
    await expect(badge).toHaveClass(/is-purchasable/);
    if (density === 'auto') await expect(nav).toHaveScreenshot('projects-badge-purchasable.png');
    await expect(page.locator('.project-list button:enabled')).toHaveCount(2);

    await page.locator('[data-reveal-id="project:1"] button').click();
    await expect(badge).toHaveText('1');
    await expect(tab).toHaveAccessibleDescription('Available: 1. Purchasable: 0. New: 0.');
    await expect(badge).not.toHaveClass(/is-purchasable/);
    await page.getByRole('tab', { name: 'Production', exact: true }).click();
    await expect(badge).not.toHaveClass(/has-new/);
    expect((await nav.boundingBox())!.height).toBe(navHeight);

    await change(page, { activeProjectIds: [] });
    await expect(badge).toHaveCount(0);
    await expect(tab).toHaveAccessibleDescription('Available: 0. Purchasable: 0. New: 0.');
    expect((await nav.boundingBox())!.height).toBe(navHeight);
    await change(page, { dismantle: 7 });
    await expect(tab).toHaveCount(0);
  });
}

test('new project highlights persist until acknowledged and removed tabs restore focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(save => {
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(save));
  }, fixture);
  await openGame(page);
  await page.getByRole('tab', { name: 'Projects', exact: true }).click();
  await expect(page.locator('[data-reveal-id="project:1"]')).not.toHaveClass(/is-reveal-highlighted/);
  const added = page.locator('[data-reveal-id="project:7"]');
  await change(page, { activeProjectIds: [1, 7] });
  await expect(added).toHaveClass(/is-reveal-highlighted/);
  await added.hover();
  await expect(added).not.toHaveClass(/is-reveal-highlighted/);
  await change(page, { projectsFlag: 0 });
  const production = page.getByRole('tab', { name: 'Production' });
  await expect(production).toHaveAttribute('aria-selected', 'true');
  await expect(production).toBeFocused();
  await change(page, { projectsFlag: 1 });
  await expect(production).toHaveAttribute('aria-selected', 'true');
  await expect(added).not.toHaveClass(/is-reveal-highlighted/);
});

test('viewed projects remain read across rotation; imports and new runs reset notification state', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(fixture => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(fixture));
  }, fixture);
  await openGame(page);
  const tab = page.getByRole('tab', { name: 'Projects', exact: true });
  await expect(tab.locator('.project-tab-badge')).toHaveText('1');
  await page.setViewportSize({ width: 1000, height: 844 });
  await change(page, { activeProjectIds: [1, 7] });
  await expect(page.locator('.project-reveal:visible')).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(tab.locator('.project-tab-badge')).not.toHaveClass(/has-new/);
  const save = Buffer.from(JSON.stringify({ ...fixture, activeProjectIds: [7] })).toString('base64');
  await page.getByRole('button', { name: 'More actions', exact: true }).click();
  await page.getByRole('button', { name: 'Import save', exact: true }).click();
  await page.getByRole('textbox', { name: 'Save string', exact: true }).fill(save);
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(tab.locator('.project-tab-badge')).toHaveText('1');
  await expect(tab.locator('.project-tab-badge')).not.toHaveClass(/has-new/);
  await change(page, { activeProjectIds: [7, 1] });
  await expect(tab).toHaveAccessibleDescription('Available: 2. Purchasable: 0. New: 1.');
  await page.getByRole('button', { name: 'More actions', exact: true }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Reset game', exact: true }).click();
  await expect(tab).toHaveCount(0);
  await expect(page.locator('[data-header-actions]')).toBeFocused();
  await change(page, { projectsFlag: 1, compFlag: 1, activeProjectIds: [1], hiddenProjectIds: fixture.hiddenProjectIds });
  await expect(tab).toHaveAccessibleDescription('Available: 1. Purchasable: 0. New: 1.');
  await tab.click();
  await expect(page.locator('[data-reveal-id="project:1"]')).toHaveClass(/is-reveal-highlighted/);
});

async function loadProjects(page: Page, width: number, height: number, save = fixture) {
  await page.setViewportSize({ width, height });
  await page.addInitScript(save => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(save));
  }, save);
  await openGame(page);
  await expect(page.locator('#section-tab-Projects')).toBeVisible();
}

test('Tab acknowledges a new unaffordable project without buying it', async ({ page }) => {
  await loadProjects(page, 320, 568);
  const tab = page.getByRole('tab', { name: 'Projects', exact: true });
  await expect(tab).toBeVisible();
  await change(page, { activeProjectIds: [1, 7] });
  await tab.press('Enter');
  const wire = page.locator('[data-reveal-id="project:7"]');
  await expect(wire).toHaveClass(/is-reveal-highlighted/);
  await expect(wire.getByRole('button')).toBeDisabled();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tabpanel')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(wire).toBeFocused();
  await expect(wire).toHaveAccessibleName(/Improved Wire Extrusion.*1,750 ops.*50% more/);
  await expect(wire).toHaveCSS('outline-style', 'solid');
  await expect(wire).not.toHaveClass(/is-reveal-highlighted/);
  await page.keyboard.press('Enter');
  await expect(wire.getByRole('button')).toBeDisabled();
  await expect(wire).toHaveAttribute('tabindex', '-1');
  await change(page, { operations: 2000, standardOps: 2000 });
  await expect(wire.getByRole('button')).toBeEnabled();
  await page.keyboard.press('Tab');
  await expect(wire.getByRole('button')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(wire).toHaveCount(0);
});

test('translations preserve pending highlights and imports only mark newly discovered projects', async ({ page }) => {
  await loadProjects(page, 390, 844);
  const tab = page.locator('#section-tab-Projects');
  const first = page.locator('[data-reveal-id="project:1"]');
  const added = page.locator('[data-reveal-id="project:7"]');
  await tab.click();
  await change(page, { activeProjectIds: [1, 7] });
  await expect(added).toHaveClass(/is-reveal-highlighted/);
  const language = (locale: string) => page.evaluate(async locale => {
    const path = '/src/i18n/index.ts';
    (await import(path)).setLocale(locale);
  }, locale);
  await language('en-XA');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-XA');
  await expect(page.locator('.section-card.is-reveal-highlighted')).toHaveCount(0);
  await expect(added).toHaveClass(/is-reveal-highlighted/);
  await language('en');
  const encoded = Buffer.from(JSON.stringify({ ...fixture, activeProjectIds: [7] })).toString('base64');
  await page.evaluate(async payload => {
    const path = '/src/game/runtime.ts';
    (await import(path)).game.import(payload);
  }, encoded);
  await expect(first).toHaveCount(0);
  await tab.click();
  await expect(added).toBeVisible();
  await expect(added).not.toHaveClass(/is-reveal-highlighted/);
  await change(page, { activeProjectIds: [7, 1] });
  await expect(first).toHaveClass(/is-reveal-highlighted/);
});

test('live prices, affordability and final-square exits follow the current snapshot', async ({ page }) => {
  const ids = [51, 133, 1002, 147];
  await loadProjects(page, 390, 844, {
    ...fixture, activeProjectIds: ids, hiddenProjectIds: ALL_PROJECTS.filter(p => !ids.includes(p.id)).map(p => p.id),
    projectFlags: { 50: 1, 121: 1, 40: 1 },
    probeTrust: 20, probeSpeed: 10, probeNav: 10, maxTrust: 20,
    operations: 10000, standardOps: 10000, funds: 1000000, creativity: 50000, yomi: 20000,
  });
  const tab = page.getByRole('tab', { name: 'Projects', exact: true });
  const project = (id: number) => page.locator(`[data-reveal-id="project:${id}"]`).getByRole('button');
  await expect(tab).toHaveAccessibleDescription('Available: 4. Purchasable: 4. New: 0.');
  await change(page, { prestigeS: 9, prestigeU: 9 });
  await expect(tab).toHaveAccessibleDescription('Available: 3. Purchasable: 3. New: 0.');
  await tab.click();
  await expect(project(147)).toHaveCount(0);
  await expect(project(51)).toHaveAccessibleName(/Photonic Chip.*10,000 ops/);
  await project(51).click();
  await expect(project(51)).toHaveAccessibleName(/Photonic Chip.*15,000 ops/);
  await expect(project(51)).toBeDisabled();
  await project(1002).click();
  await expect(project(1002)).toHaveAccessibleName(/\$2,000,000/);
  await expect(project(1002)).toBeDisabled();
  await expect(project(133)).toHaveAccessibleName(/50,000 creat, 20,000 yomi/);
  await change(page, { threnodyTitle: 'Borealis 3' });
  await project(133).click();
  await expect(project(133)).toHaveAccessibleName(/Borealis 3.*60,000 creat, 24,000 yomi/);
  await expect(project(133)).toBeDisabled();
  await page.getByRole('tab', { name: 'Production' }).click();
  await change(page, { qChipCost: 3000, operations: 5500, standardOps: 5500 });
  await expect(tab).toHaveAccessibleDescription('Available: 3. Purchasable: 1. New: 0.');
  await tab.click();
  await expect(project(51)).toHaveAccessibleName(/Photonic Chip.*3,000 ops/);
  await expect(project(51)).toBeEnabled();
  await change(page, { projectFlags: { 51: 1 } });
  await expect(project(51)).toHaveCount(0);
  await change(page, { hiddenProjectIds: [1002] });
  await expect(project(1002)).toHaveCount(0);
  await expect(project(133)).toBeVisible();
  await change(page, { prestigeU: 8 });
  await expect(project(147)).toBeVisible();
});

test('two-digit counts fit five tabs on a narrow phone, including expanded translations', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(save => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', save);
  }, readFileSync('dev-saves/06-phase3-space.json', 'utf8'));
  await openGame(page);
  // Wait for the saved space run with Autonomous Routines and Opening Book.
  await expect(page.locator('.project-tab-badge')).toHaveText('2');
  await page.locator('#section-tab-Projects').click();
  await expect(page.getByRole('button', { name: /^Opening Book / })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Autonomous Routines / })).toBeVisible();
  await page.locator('#section-tab-Production').click();
  await expect(page.getByRole('tab')).toHaveCount(5);
  // A space run cannot qualify for the emergency wire offer.
  const activeProjectIds = ALL_PROJECTS.filter(p => p.id !== 2).slice(0, 12).map(p => p.id);
  await change(page, { activeProjectIds, projectFlags: {}, hiddenProjectIds: [] });
  const nav = page.getByRole('tablist');
  for (const locale of ['en', 'en-XA']) {
    await page.evaluate(async locale => { const path = '/src/i18n/index.ts'; (await import(path)).setLocale(locale); }, locale);
    await expect(page.locator('.project-tab-badge')).toHaveText('12');
    expect(await nav.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // Each badge stays within its own touch target instead of covering a neighboring tab.
    const badge = (await page.locator('.project-tab-badge').boundingBox())!;
    const target = (await page.locator('#section-tab-Projects').boundingBox())!;
    expect(badge.x).toBeGreaterThanOrEqual(target.x);
    expect(badge.x + badge.width).toBeLessThanOrEqual(target.x + target.width);
    expect(target.height).toBeGreaterThanOrEqual(52);
  }
});
