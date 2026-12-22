import { expect, test } from '@playwright/test';

test('production ignores both development shortcuts', async ({ page }) => {
  await page.goto('/');
  const makeClip = page.getByRole('button', { name: 'Make Paperclip', exact: true });
  await expect(makeClip).toBeVisible();
  await expect(page.locator('#root')).toHaveCount(1);
  await page.keyboard.type('paperclips');
  await expect(page.getByText('Dev: Load Stage', { exact: true })).toHaveCount(0);
  await page.keyboard.type('admin');
  await expect(page.getByText('Dev: Edit State', { exact: true })).toHaveCount(0);
  await makeClip.click();
  await expect(page.locator('.header-clip-number')).toHaveText('1');
});
