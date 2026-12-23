import { openGame } from './openGame';
import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function menu(page: Page, action: string) {
  await button(page, 'More actions').click();
  await button(page, action).click();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    let attempts = 0;
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: (text: string) => new Promise<void>((resolve, reject) => {
        const id = ++attempts;
        document.body.dataset.requested = String(JSON.parse(atob(text)).state.clips);
        window.addEventListener(`answer-${id}`, event => {
          if ((event as CustomEvent).detail) resolve();
          else reject(new Error('denied'));
        }, { once: true });
      }),
    } });
    document.execCommand = () => {
      document.body.dataset.fallback = 'attempted';
      return false;
    };
    const push = history.pushState.bind(history);
    history.pushState = (...args) => {
      if (args[0]?.paperclipsOverlay) document.body.dataset.pushes = String(Number(document.body.dataset.pushes ?? 0) + 1);
      push(...args);
    };
  });
  await openGame(page);
  await button(page, 'Make Paperclip').click();
});

async function answer(page: Page, id: number, copied = false) {
  await page.evaluate(async ({ id, copied }) => {
    window.dispatchEvent(new CustomEvent(`answer-${id}`, { detail: copied }));
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  }, { id, copied });
}

test('late clipboard denial leaves the newer import and its selection alone', async ({ page }) => {
  await menu(page, 'Export save');
  await expect(page.locator('body')).toHaveAttribute('data-requested', '1');
  await menu(page, 'Import save');
  const field = page.getByRole('textbox', { name: 'Save string', exact: true });
  await field.fill('unfinished backup');
  await field.evaluate(el => (el as HTMLTextAreaElement).setSelectionRange(1, 4));
  await answer(page, 1);
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await expect(page.locator('body')).not.toHaveAttribute('data-fallback');
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('unfinished backup');
  expect(await field.evaluate(el => [(el as HTMLTextAreaElement).selectionStart, (el as HTMLTextAreaElement).selectionEnd])).toEqual([1, 4]);
});

test('a late denial cannot copy an old checkpoint over a newer export', async ({ page }) => {
  await menu(page, 'Export save');
  await expect(page.locator('body')).toHaveAttribute('data-requested', '1');
  await button(page, 'Make Paperclip').click();
  await menu(page, 'Export save');
  await expect(page.locator('body')).toHaveAttribute('data-requested', '2');
  await answer(page, 2, true);
  await expect(page.getByText('Save copied', { exact: true })).toBeVisible();
  await answer(page, 1);
  await expect(page.locator('body')).not.toHaveAttribute('data-fallback');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('an asynchronous export opens one Back entry and a dismissed retry cannot close a new export', async ({ page }) => {
  await menu(page, 'Export save');
  await answer(page, 1);
  const field = page.getByRole('textbox', { name: 'Exported save string' });
  await expect(field).toBeFocused();
  await expect(page.locator('body')).toHaveAttribute('data-pushes', '1');
  const actions = page.locator('.save-actions button');
  await expect(actions).toHaveCount(3);
  expect(await actions.evaluateAll(items => new Set(items.map(item => item.getBoundingClientRect().top)).size)).toBe(1);
  await button(page, 'Copy').click();
  await page.goBack();
  await expect(field).toHaveCount(0);
  await expect(button(page, 'More actions')).toBeFocused();
  await button(page, 'Make Paperclip').click();
  await menu(page, 'Export save');
  await answer(page, 3);
  await expect(field).toBeFocused();
  await answer(page, 2, true);
  await expect(field).toBeFocused();
  await expect(page.locator('body')).toHaveAttribute('data-pushes', '2');
  expect(JSON.parse(Buffer.from(await field.inputValue(), 'base64').toString()).state.clips).toBe(2);
  await expect(page.getByText('Save copied', { exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(button(page, 'More actions')).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
});
