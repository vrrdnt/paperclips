import { openGame } from './openGame';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

async function load(page: Page, file: string) {
  await page.addInitScript(save => {
    localStorage.setItem('upc_v2', save);
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
  }, readFileSync('dev-saves/' + file, 'utf8'));
  await openGame(page);
  await expect(page.locator('.app-body')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

for (const [width, height] of [[320, 568], [690, 320], [1280, 720]]) {
  test(`Tab and Shift+Tab keep controls between the fixed bars at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await load(page, '05-phase2-swarm.json');
    const first = width < 768 ? page.getByRole('tab', { name: 'Production' }) : page.locator('.console-open');
    await first.focus();
    let checked = 0;
    const covered = [];
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < 22; i++) {
        await page.keyboard.press(key);
        const info = await page.evaluate(() => {
          const focused = document.activeElement!;
          if (!focused.closest('.section-card')) return null;
          const bounds = focused.getBoundingClientRect();
          const top = document.querySelector('header')!.getBoundingClientRect().bottom;
          const bottom = document.querySelector('.section-tabs')?.getBoundingClientRect().top ?? innerHeight;
          return {
            name: focused.getAttribute('aria-label') ?? focused.textContent,
            hidden: bounds.top < top - 1 || bounds.bottom > bottom + 1,
          };
        });
        if (info) checked++;
        if (info?.hidden) covered.push([key, info.name]);
      }
    }
    expect(checked).toBeGreaterThan(24);
    expect(covered).toEqual([]);
  });
}

test('the last menu choice stays reachable above the tabs after a narrow-screen rotation', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await load(page, '05-phase2-swarm.json');
  await page.getByRole('button', { name: 'More actions' }).press('Enter');
  for (const [width, height] of [[320, 568], [690, 320]]) {
    await page.setViewportSize({ width, height });
    const last = page.locator('#header-actions select').last();
    await last.focus();
    await last.scrollIntoViewIfNeeded();
    const menu = await page.locator('#header-actions').boundingBox();
    expect(menu!.y + menu!.height).toBeLessThanOrEqual(height);
    expect(await last.evaluate(el => {
      const { left, bottom, width } = el.getBoundingClientRect();
      return document.elementFromPoint(left + width / 2, bottom - 2) === el;
    })).toBe(true);
  }
});

test('the settings disclosure closes when focus leaves and returns focus on export', async ({ page }) => {
  await load(page, '03-phase1-late.json');
  const more = page.getByRole('button', { name: 'More actions' });
  await more.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('combobox', { name: 'Theme' }).focus();
  for (const name of ['Universal Paperclips', 'CLOT-LIU', 'vrrdnt/paperclips', 'Privacy Policy']) {
    await page.keyboard.press('Tab');
    const link = page.getByRole('link', { name });
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS('outline-style', 'solid');
    await expect(more).toHaveAttribute('aria-expanded', 'true');
  }
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Full history' })).toBeFocused();
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    document.execCommand = () => true;
  });
  await more.press('Enter');
  await page.keyboard.press('Tab');
  const copy = page.getByRole('button', { name: 'Export save' });
  await expect(copy).toBeFocused();
  await expect(copy).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toBeVisible();
  await expect(more).toBeFocused();
  await more.press('Enter');
  await page.keyboard.press('Shift+Tab');
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await expect(more).not.toBeFocused();
});

test('headings, price keys and toggle states identify their controls', async ({ page }) => {
  await load(page, '03-phase1-late.json');
  await expect(page.getByRole('heading', { level: 1, name: 'Paperclips' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: /business/i })).toBeVisible();
  const slider = page.getByRole('slider', { name: 'Price per clip' });
  const lower = page.getByRole('button', { name: 'Decrease price per clip' });
  const higher = page.getByRole('button', { name: 'Increase price per clip' });
  const value = Number(await slider.inputValue());
  await lower.focus();
  await page.keyboard.press('Tab');
  await expect(slider).toBeFocused();
  await expect(slider).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('ArrowLeft');
  expect(Number(await slider.inputValue())).toBeCloseTo(value - 0.01);
  await page.keyboard.press('Tab');
  await expect(higher).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(slider).toHaveValue(String(value));
  for (const label of [/WireBuyer/i, /^Auto (ON|OFF)/i]) {
    const toggle = page.getByRole('button', { name: label });
    const before = await toggle.getAttribute('aria-pressed');
    expect(before).toMatch(/^(true|false)$/);
    await toggle.press('Space');
    await expect(toggle).toHaveAttribute('aria-pressed', String(before !== 'true'));
  }
});

test('dialogs still open, close and restore focus without optional browser history or UUID APIs', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await load(page, '03-phase1-late.json');
  await page.evaluate(() => {
    Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: undefined });
    history.pushState = () => { throw new DOMException('Blocked', 'SecurityError'); };
  });
  const opener = page.getByRole('button', { name: 'Full history' });
  await opener.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  expect(errors).toEqual([]);
});
