import { openGame } from './openGame';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

async function load(page: Page, swarmGifts?: number) {
  const file = swarmGifts === undefined ? '03-phase1-late' : '05-phase2-swarm';
  const save = JSON.parse(readFileSync(`dev-saves/${file}.json`, 'utf8'));
  await page.addInitScript(state => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(state));
  }, { ...save, margin: 0.25, trust: 2500, swarmGifts: swarmGifts ?? 0, processors: 50, memory: 50 });
  await openGame(page);
  await expect(page.locator('.app-body')).toBeVisible();
}

async function values(page: Page) {
  return page.evaluate(async () => {
    const modulePath = '/src/game/runtime.ts';
    const { margin, processors, memory } = (await import(modulePath)).game.state;
    return { margin, processors, memory };
  });
}

test.describe('numeric touch controls', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 620 } });

  test('a price draft does not affect sales until committed and accepts a decimal comma', async ({ page }) => {
    await load(page);
    const field = page.getByRole('textbox', { name: 'Price per clip value' });
    await field.tap();
    await expect(field).toBeFocused();
    await field.fill('0');
    expect((await values(page)).margin).toBe(.25);
    await field.fill('0,45');
    await field.press('Enter');
    await expect(field).toHaveValue('0.45');
    expect((await values(page)).margin).toBe(.45);
    await field.fill('7.80');
    await field.press('Escape');
    await expect(field).toHaveValue('0.45');
    await field.fill('4,56');
    await field.blur();
    expect((await values(page)).margin).toBe(4.56);
    await page.getByRole('button', { name: 'Increase price per clip' }).tap();
    await expect(field).toHaveValue('4.57');
    await field.fill(',35');
    await page.getByRole('button', { name: 'Decrease price per clip' }).tap();
    await expect(field).toHaveValue('0.34');
    await page.locator('.header-save-btn').click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!).state.margin)).toBe(.34);
  });

  test('invalid prices cannot corrupt the current game or its next save', async ({ page }) => {
    await load(page);
    const field = page.getByRole('textbox', { name: 'Price per clip value' });
    const plus = page.getByRole('button', { name: 'Increase price per clip' });
    await field.tap();
    const offset = async () => (await plus.boundingBox())!.y - (await field.boundingBox())!.y;
    const start = await offset();
    for (const text of ['1e308', '1.0.9', '0xAA', '-4', '9'.repeat(308)]) {
      await field.fill(text);
      expect((await values(page)).margin).toBe(.25);
      await expect(field).toHaveAttribute('aria-invalid', 'true');
      await expect(field).toHaveAccessibleDescription(/0.25/);
      expect(await offset()).toBeCloseTo(start);
      await field.blur();
      await expect(field).toHaveValue('0.25');
    }
    await page.locator('.header-save-btn').click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!).state.margin)).toBe(.25);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('a swipe or canceled touch leaves numbers alone, a tap selects the value', async ({ page }) => {
    await load(page);
    const input = page.getByRole('textbox', { name: 'Price per clip value' });
    await input.scrollIntoViewIfNeeded();
    await expect(input).toHaveAccessibleDescription(/Enter.*Escape/);
    const pointer = { pointerId: 4, pointerType: 'touch', isPrimary: true, clientX: 100, clientY: 150 };
    await input.dispatchEvent('pointerdown', pointer);
    await input.dispatchEvent('pointermove', { ...pointer, clientY: 75 });
    await input.dispatchEvent('pointerup', pointer);
    await expect(input).not.toBeFocused();
    await input.dispatchEvent('pointerdown', pointer);
    await input.dispatchEvent('pointercancel', pointer);
    await input.dispatchEvent('pointerup', pointer);
    await expect(input).not.toBeFocused();
    await input.tap();
    await expect(input).toBeFocused();
    expect(await input.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])).toEqual([0, 4]);
  });

  test('batch controls start at 20 swarm gifts and never appear for human trust', async ({ page }) => {
    await load(page);
    await page.getByRole('tab', { name: 'Computing', exact: true }).click();
    const batch = page.getByRole('textbox', { name: 'Batch allocation amount' });
    await expect(batch).toHaveCount(0);
    const changeStage = (spaceFlag: number, swarmGifts: number) => page.evaluate(async values => {
      const path = '/src/game/runtime.ts';
      const { game } = await import(path);
      Object.assign(game.state, { humanFlag: 0, ...values });
      game.publish();
    }, { spaceFlag, swarmGifts });
    await changeStage(0, 19);
    await expect(batch).toHaveCount(0);
    await changeStage(0, 20);
    await expect(batch).toBeVisible();
    await batch.fill('12');
    await page.getByRole('tab', { name: 'Production', exact: true }).click();
    await page.getByRole('tab', { name: 'Computing', exact: true }).click();
    await expect(batch).toHaveValue('12');
    await page.setViewportSize({ width: 1280, height: 840 });
    await expect(batch).toHaveValue('12');
    await page.locator('.compute-batch-actions').getByRole('button', { name: 'Processors' }).click();
    await expect(batch).toHaveCount(0);
    expect((await values(page)).processors).toBe(62);
    await changeStage(1, 20);
    await expect(batch).toBeVisible();
    await changeStage(1, 19);
    await expect(batch).toHaveCount(0);
  });

  test('invalid batches never silently become larger purchases', async ({ page }) => {
    await load(page, 2400);
    await page.getByRole('tab', { name: 'Computing', exact: true }).click();
    const field = page.getByRole('textbox', { name: 'Batch allocation amount' });
    const buy = page.locator('.compute-batch-actions').getByRole('button', { name: 'Processors' });
    for (const text of ['1.5', '1,5', '-15', '1e2', '2 3', '2,401']) {
      await field.fill(text);
      await expect(field).toHaveValue(text);
      await expect(buy).toBeDisabled();
      await expect(field).toHaveAccessibleDescription(/2,400/);
    }
    await field.fill('1,200');
    await expect(buy).toBeEnabled();
    await buy.tap();
    expect((await values(page)).processors).toBe(1250);
    await expect(field).toHaveValue('');
    await page.locator('.compute-batch-control').getByRole('button', { name: 'Max', exact: true }).tap();
    await expect(field).toHaveValue('1200');
    await page.locator('.compute-batch-actions').getByRole('button', { name: 'Memory' }).tap();
    expect((await values(page)).memory).toBe(1250);
    await expect(field).toHaveCount(0);
  });
});

test('desktop range announces dollars and syncs a change after a canceled drag', async ({ page }) => {
  await load(page);
  const slider = page.getByRole('slider', { name: 'Price per clip' });
  await expect(slider).toHaveAttribute('aria-valuetext', '$0.25');
  await slider.dispatchEvent('pointerdown', { pointerType: 'mouse' });
  await slider.dispatchEvent('pointercancel', { pointerType: 'mouse' });
  await slider.press('ArrowRight');
  await expect(slider).toHaveValue('0.26');
  await expect(slider).toHaveAttribute('aria-valuetext', '$0.26');
});
