import { expect, test, type Page } from '@playwright/test';
import { A } from '../../src/game/artifacts';
import { lot, lots, showPortfolio } from './portfolio';

test('repeated tickers stay distinct through sales and price changes', async ({ page }) => {
  const warnings: string[] = [];
  page.on('console', entry => { if (/same key/i.test(entry.text())) warnings.push(entry.text()); });
  await showPortfolio(page);
  const table = page.getByRole('table', { name: 'Stock holdings' });
  const rows = table.locator('tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(table.getByRole('rowheader', { name: /^AL/ })).toHaveCount(2);
  await expect(rows.first().getByRole('cell', { name: '$18.00, up from $12.00' })).toBeVisible();
  await expect(rows.nth(1).getByRole('cell', { name: '$4.00, down from $9.00' })).toBeVisible();
  await expect(rows.last().getByRole('cell', { name: '$314.00, unchanged' })).toBeVisible();
  await expect(rows.last()).toContainText('1 share');
  await expect(rows.last()).not.toContainText('+$0.00');
  const trace = rows.last().locator('polyline');
  await expect(trace).toHaveAttribute('points', '3,9 89,9');
  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    const sold = game.state.stocks.shift();
    game.state.bankroll += sold.val;
    Object.assign(game.state.stocks[1], { price: 319, prevPrice: 314, profit: 5, val: 319, priceHistory: [314, 319] });
    game.publish();
  });
  await expect(rows).toHaveCount(2);
  await expect(table.getByRole('rowheader', { name: /^AL/ })).toHaveCount(1);
  await expect(table).not.toContainText('4,260');
  await expect(rows.last()).toContainText('+$5.00');
  await expect(trace).not.toHaveAttribute('points', '3,9 89,9');
  await expect(page.locator('.investment-panel .stat-value-lg')).toHaveText('$19,311.00');
  expect(warnings).toEqual([]);
});

test('transfer buttons quote the exact credit, keep cents below $1 and save only cash transfers', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await showPortfolio(page, { bankroll: 0 });
  const deposit = page.getByRole('button', { name: 'Deposit All', exact: true });
  const withdraw = page.getByRole('button', { name: 'Withdraw', exact: true });
  await expect(deposit).toBeDisabled();
  await expect(withdraw).toBeDisabled();
  const risk = page.getByRole('combobox', { name: 'Risk', exact: true });
  await risk.selectOption('hi');
  await expect(risk).toHaveValue('hi');
  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    game.state.funds += 12.30;
    game.publish();
  });
  await expect(deposit).toHaveAccessibleDescription('×2 $24.00 Deposits discard cents. Withdraw cash only.');
  await deposit.click();
  await expect(deposit).toBeDisabled();
  await expect(deposit).not.toContainText('×2');
  await expect(withdraw).toHaveAccessibleDescription('×2 $48.00 Deposits discard cents. Withdraw cash only.');
  await withdraw.click();
  await expect(withdraw).toBeDisabled();
  await expect(deposit).toContainText('$48.00');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!));
  expect(saved.state).toMatchObject({
    investRisk: 'hi', bankroll: 0, funds: 48, ledger: 36,
    usedRunArtifactTriggers: [A.MARTINGALES_DEMON, A.MUNGERS_REGRET], stocks: lots,
  });
});

for (const locale of ['en', 'en-XA']) {
  test(`large holdings keep readable amounts without clipping at 320px in ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await showPortfolio(page, {
      funds: 270065.99, bankroll: 825083279902.25,
      stocks: [lot('HOLD', 1e6, 316e6, 1235, 1551), lot('LOOOOONG', 1e6, -3501e6, 18389, 14888)],
    }, locale);
    await page.evaluate(() => document.fonts.ready);
    const panel = page.locator('.investment-panel');
    await expect(panel.locator('tbody tr').first().locator('td').last()).toHaveAccessibleName(/\$1,551,000,000\.00/);
    await expect(panel.locator('tbody tr').last()).toContainText('−$3.5B');
    await expect(panel.locator('.investment-transfers button').last()).toHaveAccessibleDescription(/\$1,650,166,559,804\.50/);
    for (const density of ['auto', 'compact', 'comfortable']) {
      await page.evaluate(async density => {
        const path = '/src/browser/density.ts';
        (await import(path)).setDensity(density);
      }, density);
      expect(await panel.evaluate(el => [el, ...el.querySelectorAll('td, th, .btn, .stat-row')].filter(
        cell => cell.scrollWidth > cell.clientWidth + 1,
      ).map(cell => cell.textContent))).toEqual([]);
    }
  });
}

async function sellFirst(page: Page, all = false) {
  await page.evaluate(async all => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    do {
      game.state.bankroll += game.state.stocks.shift().val;
    } while (all && game.state.stocks.length);
    game.publish();
  }, all);
}

test('an open company follows its own purchase through repricing and a sale', async ({ page }) => {
  await showPortfolio(page, { stocks: [lots[0], lots[0], lots[2]] });
  const buttons = page.locator('.stock-open');
  const chosen = buttons.nth(1);
  await expect(chosen).toHaveAccessibleName('AL, 710 shares. View company');
  await expect(chosen).toHaveAttribute('aria-haspopup', 'dialog');
  await chosen.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Alder Letterpress (AL)' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  await expect(dialog).toContainText('Prints the numbered tags tied to new wire reels.');
  await expect(dialog.locator('.stock-position dd')).toHaveText(['710', '$12,780.00', '+$4,260.00']);
  await expect(dialog).toContainText('Last 5 quotes');
  await expect(dialog).toContainText('Low $8.00 · High $18.00');
  await sellFirst(page);
  await expect(dialog.getByRole('status')).toBeEmpty();
  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    const selected = game.state.stocks[0];
    Object.assign(selected, { price: 14, prevPrice: 18, profit: 1420, val: 9940 });
    selected.priceHistory.push(14);
    game.publish();
  });
  await expect(dialog).toContainText('Last 6 quotes');
  await expect(dialog.locator('.stock-quote-head')).toContainText('−$4.00');
  await expect(dialog.locator('.stock-position dd')).toHaveText(['710', '$9,940.00', '+$1,420.00']);
  await sellFirst(page);
  await expect(dialog.getByRole('status')).toContainText('This holding was sold');
  await expect(dialog.locator('.stock-position dd')).toHaveText(['710', '$9,940.00', '+$1,420.00']);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('#investment-risk')).toBeFocused();
  await expect(buttons).toHaveCount(1);
  await buttons.press('Space');
  await expect(dialog).toContainText('Waiting for the next quote');
  await expect(dialog.locator('polyline')).toHaveCount(0);
  await expect(dialog.locator('.stock-position dd')).toHaveText(['1', '$314.00', '$0.00']);
  await sellFirst(page);
  await expect(dialog).toContainText('Only one price was recorded.');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('#investment-risk')).toBeFocused();
});

test('keyboard focus stays in investments through an automatic sale', async ({ page }) => {
  await showPortfolio(page);
  const buttons = page.locator('.stock-open');
  await buttons.first().focus();
  await sellFirst(page);
  await expect(buttons.first()).toBeFocused();
  await expect(buttons.first()).toContainText('DBCE');
  await sellFirst(page, true);
  await expect(buttons).toHaveCount(0);
  await expect(page.locator('#investment-risk')).toBeFocused();
});

test.describe('touch company profiles', () => {
  test.use({ hasTouch: true });
  test('tapping any column opens the same profile, Back restores the row without changing game or storage', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 720 });
    await showPortfolio(page);
    const row = page.locator('.stock-table tbody tr').nth(1);
    const read = () => page.evaluate(async () => {
      const path = '/src/game/runtime.ts';
      const { game } = await import(path);
      return { state: JSON.stringify(game.state), storage: JSON.stringify(localStorage) };
    });
    const before = await read();
    for (const cell of await row.locator('th, td').all()) {
      await row.evaluate(element => element.scrollIntoView({ block: 'center' }));
      const box = (await cell.boundingBox())!;
      // Exercise actual hit testing across cells, including the sparkline.
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height * .7);
      const dialog = page.getByRole('dialog', { name: 'Darrow & Bly Electric (DBCE)' });
      await expect(dialog).toContainText('Winds transformers');
      await expect(dialog).toContainText('Coalport');
      await expect(dialog.locator('.stock-position dd')).toHaveText(['200', '$800.00', '−$750.00']);
      await page.waitForFunction(() => !!history.state?.paperclipsOverlay);
      await page.goBack();
      await expect(dialog).toHaveCount(0);
      await expect(row.getByRole('button')).toBeFocused();
      await expect(page.locator('#section-tab-Strategy')).toHaveAttribute('aria-selected', 'true');
    }
    expect(await read()).toEqual(before);
  });

  test('a profile keeps the right section and position when the phone turns', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 410 });
    await showPortfolio(page, { stocks: [lot('URFN', 1e6, -3501e6, 18389, 14888)] }, 'en-XA');
    const button = page.locator('.stock-open');
    await button.tap();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Underwood');
    await expect(dialog).toContainText('−$3,501,000,000.00');
    for (const [width, height] of [[320, 568], [740, 320], [1024, 640], [375, 660]]) {
      await page.setViewportSize({ width, height });
      await expect(dialog.locator('.dialog-close')).toBeInViewport({ ratio: 1 });
      await expect.poll(() => dialog.evaluate(el =>
        [el, ...el.querySelectorAll('.stock-interior, .stock-overview, .stock-figures, .stock-position, .stock-quotes')]
          .filter(part => part.scrollWidth > part.clientWidth + 1)
          .map(part => part.className))).toEqual([]);
      const last = dialog.locator('.stock-position dd').last();
      await last.scrollIntoViewIfNeeded();
      await expect(last).toBeInViewport({ ratio: 1 });
    }
    await dialog.locator('.dialog-close').tap();
    await expect(page.locator('#section-tab-Strategy')).toHaveAttribute('aria-selected', 'true');
    await expect(button).toBeFocused();
    await expect(button).toBeInViewport({ ratio: 1 });
  });
});
