import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('a short phone panel stays stable at the tablet breakpoint', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.addInitScript(save => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', save);
  }, readFileSync('dev-saves/01-phase1-start.json', 'utf8'));
  await page.goto('/');
  await page.getByRole('tab', { name: 'Computing' }).click();
  await page.setViewportSize({ width: 768, height: 800 });
  const layouts = await page.evaluate(async () => {
    const frames = [];
    for (let i = 0; i < 16; i++) {
      await new Promise(requestAnimationFrame);
      frames.push({
        mobile: matchMedia('(max-width: 767px)').matches,
        tabs: !!document.querySelector('[role=tablist]'),
      });
    }
    return frames.slice(-8);
  });
  for (const frame of layouts) {
    expect(frame.tabs).toBe(frame.mobile);
    expect(frame).toEqual(layouts[0]);
  }
  await page.getByRole('button', { name: 'Full history' }).click();
  await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveCSS('overflow-y', 'scroll');
});
