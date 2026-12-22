import { expect, test } from '@playwright/test';

test('closing a stale tab preserves the newer save and offers an export', async ({ page, context }) => {
  await context.addInitScript(() => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
  });
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Make Paperclip', exact: true }).click();
  await page.locator('.header-save-btn').click();
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.locator('.header-clip-number')).toHaveText('1');
  await other.getByRole('button', { name: 'Make Paperclip', exact: true }).click();
  await other.locator('.header-save-btn').click();
  await expect(other.locator('.header-clip-number')).toHaveText('2');
  const checkpoints = () => other.evaluate(() => [
    localStorage.getItem('upc_v2'), localStorage.getItem('upc_v2_backup'),
  ]);
  const before = await checkpoints();
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('.header-save-btn').click();
  const warning = page.getByRole('alert');
  await expect(warning).toContainText('Saving paused');
  await expect(page.getByRole('button', { name: 'Save game' })).toHaveAccessibleDescription(/Saving paused/);
  await expect(warning.getByRole('button', { name: 'Export save' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => page.isClosed()).toBe(true);
  expect(await checkpoints()).toEqual(before);
  await other.reload();
  await expect(other.locator('.header-clip-number')).toHaveText('2');
  await expect(other.getByRole('alert')).toHaveCount(0);
});
