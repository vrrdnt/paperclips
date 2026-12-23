import { expect, type Page } from '@playwright/test';
import { test } from './installed';
import { readFile } from 'node:fs/promises';
import { MAX_BACKUP_BYTES } from '../../src/browser/backup';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test.beforeEach(async ({ page, origin }) => {
  await page.addInitScript(() => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(origin.root);
  await button(page, 'Make Paperclip').click();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
});

test('download and restore offline, with no change until the import is confirmed', async ({ page, origin }) => {
  await origin.disconnect();
  await button(page, 'More actions').click();
  const ready = page.waitForEvent('download');
  await button(page, 'Download backup').click();
  const backup = await ready;
  expect(backup.suggestedFilename()).toMatch(/^paperclips-.*\.txt$/);
  const buffer = await readFile(await backup.path());
  const decoded = JSON.parse(Buffer.from(buffer.toString(), 'base64').toString());
  expect(decoded.state.clips).toBe(1);
  expect(decoded.savedAt).toBe(0);
  await button(page, 'Make Paperclip').click();
  await button(page, 'Save game').click();
  const checkpoints = () => page.evaluate(() => [localStorage.getItem('upc_v2'), localStorage.getItem('upc_v2_backup')]);
  const before = await checkpoints();
  await button(page, 'More actions').click();
  await button(page, 'Import save').click();
  await page.getByLabel('Choose backup file').setInputFiles({ name: 'copy.txt', mimeType: 'text/plain', buffer });
  await expect(page.getByRole('status')).toContainText('new clip count will be 1.');
  await expect(page.locator('.header-clip-number')).toHaveText('2');
  expect(await checkpoints()).toEqual(before);
  await button(page, 'Import').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.header-clip-number')).toHaveText('1');
  const [primary, previous] = await checkpoints();
  expect(JSON.parse(primary!).state.clips).toBe(1);
  expect(previous).toBe(before[0]);
});

test('a bad or oversized file cannot replace a live game', async ({ page }) => {
  await button(page, 'More actions').click();
  await button(page, 'Import save').click();
  const file = page.getByLabel('Choose backup file');
  await file.setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('e30=') });
  await expect(page.getByRole('status')).toContainText('Missing or invalid clips.');
  await button(page, 'Import').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await file.setInputFiles({ name: 'large.txt', mimeType: 'text/plain', buffer: Buffer.alloc(MAX_BACKUP_BYTES + 1) });
  await expect(page.getByRole('status')).toContainText('8 MiB');
  await expect(button(page, 'Import')).toBeDisabled();
  await button(page, 'Cancel').click();
  await expect(page.locator('.header-clip-number')).toHaveText('1');
});

test('a delayed file read cannot override a newer paste', async ({ page }) => {
  await page.evaluate(() => {
    File.prototype.text = () => new Promise(resolve => {
      window.addEventListener('finish-read', () => resolve('e30='), { once: true });
    });
  });
  await button(page, 'More actions').click();
  await button(page, 'Import save').click();
  await page.getByLabel('Choose backup file').setInputFiles({
    name: 'slow.txt', mimeType: 'text/plain', buffer: Buffer.from('e30='),
  });
  const text = page.getByRole('textbox', { name: 'Save string', exact: true });
  await text.fill('pasted');
  await page.evaluate(() => window.dispatchEvent(new Event('finish-read')));
  await expect(text).toHaveValue('pasted');
});

for (const step of ['object URL', 'download'] as const) {
  test(`a blocked ${step} leaves a selected, usable backup even without clipboard access`, async ({ page, origin }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await origin.disconnect();
    await page.evaluate(step => {
      const blocked = () => { throw new Error('Unavailable'); };
      if (step === 'object URL') URL.createObjectURL = blocked;
      else HTMLAnchorElement.prototype.click = blocked;
      Object.defineProperty(navigator, 'clipboard', { value: undefined });
      document.execCommand = () => false;
    }, step);
    await button(page, 'More actions').click();
    await button(page, 'Download backup').click();
    const field = page.getByRole('textbox', { name: 'Exported save string' });
    await expect(field).toHaveAccessibleDescription(/download couldn’t start/);
    await expect(field).toBeFocused();
    const encoded = await field.inputValue();
    const save = JSON.parse(Buffer.from(encoded, 'base64').toString());
    expect(save.state.clips).toBe(1);
    expect(save.savedAt).toBe(0);
    await button(page, 'Copy').click();
    await expect(field).toHaveAccessibleDescription(/Copy the selected text/);
    await button(page, 'Download backup').click();
    await expect(field).toBeFocused();
    await expect(field).toHaveValue(encoded);
    expect(await field.evaluate(el => {
      const area = el as HTMLTextAreaElement;
      return area.selectionStart === 0 && area.selectionEnd === area.value.length;
    })).toBe(true);
    await expect(page.locator('a[download]')).toHaveCount(0);
    await button(page, 'Close').click();
    await expect(page.locator('.header-clip-number')).toHaveText('1');
    expect(errors).toEqual([]);
  });
}
