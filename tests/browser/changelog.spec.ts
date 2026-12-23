import { expect, test, type Page } from '@playwright/test';
import { openGame } from './openGame';
import { CHANGELOG } from '../../src/changelog';

async function openHistory(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await openGame(page);
  await page.getByRole('button', { name: 'More actions', exact: true }).click();
  await page.getByRole('button', { name: 'Changelog', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Changelog' });
  const search = dialog.getByRole('searchbox', { name: 'Search changelog' });
  const list = dialog.getByRole('region', { name: 'Version history' });
  await expect(dialog.getByRole('heading', { name: 'Workshop 2.0' })).toBeVisible();
  return { dialog, search, list };
}

test('release links stay fixed when searches hide the intervening releases', async ({ page }) => {
  const { dialog, search, list } = await openHistory(page, 1280, 800);
  await expect(dialog.locator('.changelog-subtitle')).toHaveText(/^(Build [0-9a-f]{7,40}|Version history)$/);
  const links = list.getByRole('link');
  await expect(links).toHaveCount(CHANGELOG.length);
  const urls = await links.evaluateAll(items => items.map(link => (link as HTMLAnchorElement).href));
  expect(new Set(urls).size).toBe(CHANGELOG.length);
  expect(urls.every(url => url.startsWith('https://github.com/vrrdnt/paperclips/'))).toBe(true);
  expect(urls[urls.length - 1]).toMatch(/\/tree\/v1\.0\.0$/);
  await search.fill('v2.3.21');
  await expect(links).toHaveCount(1);
  await expect(links).toHaveAttribute('href', /\/compare\/v2\.3\.20\.\.\.v2\.3\.21$/);
  await expect(links).toHaveAccessibleName('View v2.3.21 on GitHub');
  await expect(links).toHaveAttribute('rel', 'noopener noreferrer');
  await search.fill('2026-09-13');
  await expect(links).toHaveCount(1);
  await expect(links).toHaveAttribute('href', /\/compare\/v2\.3\.21\.\.\.53bf839[0-9a-f]{33}$/);
  await search.fill('  autONomous   2.3.23 ');
  await expect(links).toHaveCount(1);
  await expect(links).toHaveAttribute('href', /\/compare\/53bf839[0-9a-f]{33}\.\.\.b781b64[0-9a-f]{33}$/);
  await expect(list.getByRole('status')).toHaveText('1 matching update');
});

test('keyboard scrolling, clearing search and returning to the game work on a phone', async ({ page }) => {
  const { dialog, list, search } = await openHistory(page, 320, 568);
  await dialog.getByRole('button', { name: 'Close changelog' }).focus();
  await page.keyboard.press('Tab');
  await expect(search).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(list).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(list.getByRole('link').first()).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(list).toBeFocused();
  await page.keyboard.press('End');
  await expect.poll(() => list.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(2);
  await search.fill('MegaClipper');
  await expect(list.getByRole('heading', { name: 'Workshop 2.0' })).toBeVisible();
  expect(await list.evaluate(el => el.scrollTop)).toBe(0);
  await search.fill('missing update');
  await expect(list.getByRole('status')).toHaveText(/No matching notes/);
  await search.press('Escape');
  await expect(search).toHaveValue('');
  await expect(list.getByRole('link')).toHaveCount(CHANGELOG.length);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'More actions' })).toBeFocused();
});

test('long labels fit through rotation and the on-screen keyboard', async ({ page }) => {
  const { search } = await openHistory(page, 390, 844);
  await search.fill('2.3.21');
  await page.evaluate(async () => {
    const locale = '/src/i18n/index.ts';
    (await import(locale)).setLocale('en-XA');
    await document.fonts.ready;
  });
  const modal = page.locator('.changelog-dialog');
  await expect(modal.locator('input')).toHaveValue('2.3.21');
  for (const [width, height] of [[690, 320], [320, 260], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => modal.evaluate(el => {
      const parts = [el, ...el.querySelectorAll('.changelog-modal-head, .changelog-list, .changelog-entry')];
      const bottom = el.getBoundingClientRect().bottom;
      return bottom <= innerHeight && parts.every(part => part.clientWidth >= part.scrollWidth) &&
        el.querySelector('.changelog-list')!.clientHeight > 36;
    })).toBe(true);
  }
  await page.goBack();
  await expect(modal).toHaveCount(0);
});
