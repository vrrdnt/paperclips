import { test, expect, type Page, type Locator } from '@playwright/test';
import { makeInitialState } from '../../src/game/state';
import { ALL_PROJECTS } from '../../src/game/projects';
import { openGame } from './openGame';

async function start(page: Page, ids: number[], operations = 0, width = 390, height = 700) {
  await page.setViewportSize({ width, height });
  const state = {
    ...makeInitialState(), projectsFlag: 1, compFlag: 1, memory: 50,
    // A purchased upgrade gives Tab a real destination after the last project,
    // even when the browser keeps focus on the final element of the page.
    operations, standardOps: operations, activeProjectIds: ids, projectFlags: { 50: 1, 11: 1 },
    hiddenProjectIds: ALL_PROJECTS.filter(p => !ids.includes(p.id)).map(p => p.id),
  };
  await page.addInitScript(save => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(save));
  }, state);
  await openGame(page);
  await expect(page.locator('.app-body')).toBeVisible();
  if (width < 768) {
    await page.locator('#section-tab-Projects').press('Enter');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('tabpanel')).toBeFocused();
    await page.keyboard.press('Tab');
  }
  await page.evaluate(() => document.fonts.ready);
}

const card = (page: Page, id: number) => page.locator(`[data-reveal-id="project:${id}"]`);

async function setOps(page: Page, amount: number) {
  await page.evaluate(async value => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    Object.assign(game.state, { operations: value, standardOps: value });
    game.publish();
  }, amount);
}

async function unobscured(row: Locator) {
  await expect.poll(() => row.evaluate(el => {
    const top = document.querySelector('.app-header')!.getBoundingClientRect().bottom;
    const bottom = document.querySelector('.section-tabs')?.getBoundingClientRect().top ?? innerHeight;
    const bounds = el.getBoundingClientRect();
    return bounds.top >= top && bounds.bottom <= bottom;
  })).toBe(true);
}

for (const [width, height] of [[320, 568], [690, 320], [1280, 720]]) {
  test(`a restored list of unavailable projects is keyboard-readable at ${width}×${height}`, async ({ page }) => {
    await start(page, [1, 3, 4, 5, 6, 7, 8, 9, 10], 0, width, height);
    const first = card(page, 1);
    await expect(page.locator('.project-reveal[tabindex="0"]')).toHaveCount(1);
    if (width >= 768) await first.focus();
    await expect(first).toBeFocused();
    await expect(first).toHaveAccessibleName(/Improved AutoClippers.*750 ops.*25%/);
    await expect(first).toHaveAccessibleDescription(/Up and Down.*Home and End/);
    await expect(first).toHaveAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown Home End');
    await expect(first.getByRole('button')).toBeDisabled();
    if (width === 690) {
      await page.evaluate(async () => {
        const path = '/src/i18n/index.ts';
        (await import(path)).setLocale('en-XA');
      });
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-XA');
    }
    for (const [key, id] of [
      ['ArrowUp', 1], ['ArrowDown', 3], ['Shift+End', 3], ['End', 10],
      ['ArrowDown', 10], ['ArrowUp', 9], ['Home', 1],
    ] as const) {
      await page.keyboard.press(key);
      await expect(card(page, id)).toBeFocused();
      await unobscured(card(page, id));
    }
    await unobscured(page.locator('.projects-panel .section-title'));
    await page.keyboard.press('Enter');
    await expect(first.getByRole('button')).toBeDisabled();
    await page.keyboard.press('Tab');
    await expect(page.locator('.active-effects summary')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(first).toBeFocused();
  });
}

test('a keyboard purchase moves to the nearest project without spending twice on held Enter', async ({ page }) => {
  await start(page, [1, 7], 2500);
  await expect(card(page, 1).getByRole('button')).toBeFocused();
  await page.keyboard.down('Enter');
  const next = card(page, 7).getByRole('button');
  await expect(next).toBeFocused();
  await expect(card(page, 1)).toHaveCount(0);
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(next).toBeEnabled();
  await expect(next).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('.project-list .empty-state')).toBeFocused();
  await expect(page.locator('.project-list')).toHaveText('No active projects');
});

test('the reader follows a disabled repeatable project as its price changes', async ({ page }) => {
  await start(page, [51], 10000);
  const chip = card(page, 51);
  const button = chip.getByRole('button');
  await expect(button).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(chip).toBeFocused();
  await expect(chip).toHaveAccessibleName(/Photonic Chip.*15,000 ops/);
  await expect(button).toBeDisabled();
  await setOps(page, 15000);
  await expect(button).toBeEnabled();
  await expect(chip).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  await setOps(page, 14999);
  await expect(chip).toBeFocused();
  await expect(button).toBeDisabled();
});

test('arrow keys switch between readable cards and buttons and a last-row purchase moves back', async ({ page }) => {
  await start(page, [1, 5, 7], 1750);
  await expect(card(page, 1).getByRole('button')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(card(page, 5)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(card(page, 7).getByRole('button')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(card(page, 7)).toHaveCount(0);
  await expect(card(page, 5)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(card(page, 1)).toBeFocused();
  await expect(card(page, 1).getByRole('button')).toBeDisabled();
});

test('pointer purchases and hidden panels never take keyboard focus', async ({ page }) => {
  await start(page, [1, 7], 2500);
  await card(page, 1).getByRole('button').click();
  await expect(card(page, 1)).toHaveCount(0);
  await expect(page.locator('.project-list :focus')).toHaveCount(0);
  await card(page, 7).getByRole('button').focus();
  const production = page.locator('#section-tab-Production');
  await production.press('Enter');
  await setOps(page, 0);
  await expect(production).toBeFocused();
  await expect(card(page, 7)).toBeHidden();
  await expect(page.locator('.project-list :focus')).toHaveCount(0);
});
