import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { openGame } from './openGame';

async function checkReadings(page: Page) {
  const issues = await page.evaluate(async () => {
    await document.fonts.ready;
    const problems: string[] = [];
    const ink = (element: Element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return [...range.getClientRects()].filter(r => r.width && r.height);
    };
    // A panel can fit the viewport while the label paints over the number
    // or a narrower button silently cuts off its price.
    const items = '.stat-row, .equipment-controls button, .equipment-price, .equipment-refund, .compute-batch-actions button';
    for (const el of document.querySelectorAll<HTMLElement>(items)) {
      if (!el.offsetWidth) continue;
      const box = el.getBoundingClientRect();
      if (el.scrollWidth > el.clientWidth + 1 || ink(el).some(r => r.left < box.left - 1 || r.right > box.right + 1)) {
        problems.push('Clipped ' + el.textContent);
      }
      if (el.matches('.drone-batch-btn .equipment-price') && ink(el).length > 1) {
        problems.push('Split batch price ' + el.textContent);
      }
      const label = el.querySelector(':scope > .stat-label');
      const reading = el.querySelector(':scope > :is(.stat-value, .stat-value-lg)');
      if (!label || !reading) continue;
      const numbers = ink(reading);
      if (ink(label).some(a => numbers.some(b =>
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2 &&
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0))) {
        problems.push('Overlap ' + el.textContent);
      }
    }
    return problems;
  });
  expect(issues).toEqual([]);
}

for (const [width, theme] of [[320, 'amber'], [390, 'graphite'], [768, 'phosphor'], [1000, 'amber']] as const) {
  test(`full equipment prices and separate readings at ${width}px in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.addInitScript(({ state, theme }) => {
      Date.now = () => 1789200000000;
      window.setInterval = (() => 0) as unknown as typeof window.setInterval;
      localStorage.setItem('upc_v2', JSON.stringify({ ...state, swarmGifts: 120_000 }));
      localStorage.setItem('paperclips.theme', theme);
    }, { state: JSON.parse(readFileSync('dev-saves/05-phase2-swarm.json', 'utf8')), theme });
    await openGame(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.locator('.drone-build-controls .equipment-build .equipment-price:visible')).toHaveCount(4);
    await expect(page.locator('.factory-build-controls .equipment-build .equipment-price:visible')).toHaveCount(1);
    await expect(page.locator('.drone-batch-btn .equipment-price:visible')).toHaveCount(12);
    await expect(page.locator('.equipment-refund:visible')).toHaveCount(5);
    await checkReadings(page);
    await page.evaluate(async () => {
      const locale = '/src/i18n/index.ts', runtime = '/src/game/runtime.ts';
      (await import(locale)).setLocale('en-XA');
      const { game } = await import(runtime);
      Object.assign(game.state, { wireDroneCost: 8.23e15, batteryLevel: 999999, storedPower: 5e9 });
      game.publish();
    });
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-XA');
    // WebKit can subtract a visible scrollbar from the CSS viewport.
    const tabbed = await page.evaluate(() => matchMedia('(max-width: 767px)').matches);
    for (const section of ['Production', 'Computing']) {
      if (tabbed) await page.locator('#section-tab-' + section).click();
      if (section === 'Computing') await expect(page.locator('.compute-batch-actions button:visible')).toHaveCount(2);
      for (const density of ['compact', 'comfortable']) {
        await page.evaluate(async density => {
          const path = '/src/browser/density.ts';
          (await import(path)).setDensity(density);
        }, density);
        await checkReadings(page);
      }
    }
    const buttons = page.locator('.compute-allocations button');
    await expect(buttons).toHaveCount(2);
    const ends = await buttons.evaluateAll(list => list.map(el => el.getBoundingClientRect().bottom));
    expect(Math.abs(ends[1] - ends[0])).toBeLessThan(1);
  });
}
