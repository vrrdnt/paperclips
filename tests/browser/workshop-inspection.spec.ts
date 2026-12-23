import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { makeInitialState, type GameState } from '../../src/game/state';
import { openGame } from './openGame';

const twin: GameState = JSON.parse(readFileSync('dev-saves/02-phase1-strategy.json', 'utf8'));

async function load(page: Page, state: GameState, locale = 'en') {
  await page.addInitScript(({ state, locale }) => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(state));
    localStorage.setItem('paperclips.locale', locale);
  }, { state, locale });
  await openGame(page);
  await expect(page.locator('.workshop')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return page.locator('.machine-dialog');
}

test('the drawing opens a live hand press and Back returns to the same game', async ({ page }) => {
  const dialog = await load(page, makeInitialState(19));
  const opener = page.getByRole('button', { name: 'Inspect paperclip machine' });
  await expect(opener).toHaveAttribute('aria-haspopup', 'dialog');
  await page.locator('.workshop').click();
  await expect(dialog).toHaveAccessibleName('Paperclip machine');
  await expect(dialog.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const belt = dialog.getByRole('button', { name: 'Belt', exact: true });
  await belt.click();
  await expect(belt).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.getByRole('region')).toHaveAccessibleName('Belt');
  await expect(dialog).toContainText('The belt holds three clips');
  const make = dialog.getByRole('button', { name: 'Make Paperclip', exact: true });
  for (let i = 1; i <= 4; i++) {
    await make.click();
    await expect(page.locator('.header-clip-number')).toHaveText(String(i));
  }
  for (const name of ['Press', 'Drive', 'Wire']) {
    await dialog.getByRole('button', { name, exact: true }).click();
    await expect(dialog.locator('.machine-fittings')).toHaveCount(0);
    await expect(dialog).not.toContainText('MegaClipper');
    await expect(dialog).not.toContainText('AutoClipper');
  }
  await expect(dialog.locator('.machine-readings dd').first()).toHaveText('996');
  await expect(dialog.getByRole('button', { name: /^Buy wire/ })).toBeDisabled();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(page.locator('.header-clip-number')).toHaveText('4');
});

test('using the last wire and buying a spool are separate keyboard actions', async ({ page }) => {
  const dialog = await load(page, { ...makeInitialState(19), wire: 1, funds: 20 });
  const opener = page.locator('.workshop-open');
  await opener.focus();
  await page.keyboard.press('Enter');
  await dialog.getByRole('button', { name: 'Wire', exact: true }).click();
  const make = dialog.getByRole('button', { name: 'Make Paperclip' });
  await make.focus();
  await page.keyboard.press('Enter');
  await expect(make).toBeDisabled();
  await expect(dialog.locator('.workshop-wire')).toHaveCount(0);
  await expect(dialog.locator('.manual-press')).toBeFocused();
  await expect(dialog.getByRole('status')).toHaveText('Out of wire');
  await page.keyboard.press('Enter');
  await expect(dialog.locator('.machine-readings dd')).toHaveText(['0', '1,000', '$20.00']);
  const buy = dialog.getByRole('button', { name: 'Buy wire ($20)', exact: true });
  await buy.focus();
  await page.keyboard.press('Enter');
  await expect(buy).toBeDisabled();
  await expect(dialog.locator('.wire-orders')).toBeFocused();
  await expect(dialog.locator('.machine-readings dd')).toHaveText(['1,000', '1,000', '$0.00']);
  await expect(dialog.locator('.workshop-wire')).toBeVisible();
  await expect(make).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(page.locator('.workshop-wire')).toBeVisible();
  await expect(page.locator('.header-clip-number')).toHaveText('1');
});

test('the tablet reel follows the last stroke, refilling and another pull', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 970 });
  const dialog = await load(page, { ...makeInitialState(19), wire: 1, funds: 20 });
  const reel = page.getByRole('button', { name: 'Inspect reel' });
  await expect(reel).toHaveAccessibleDescription(/wire feed.*0\.1% full/i);
  await page.getByRole('button', { name: 'Make Paperclip' }).click();
  await expect(reel).toHaveAccessibleDescription(/wire feed.*out of wire/i);
  await reel.locator('svg').first().click();
  await expect(dialog.getByRole('region')).toHaveAccessibleName('Wire');
  await expect(dialog.locator('.workshop-wire')).toHaveCount(0);
  await dialog.getByRole('button', { name: /^Buy wire/ }).click();
  await page.goBack();
  await expect(reel).toBeFocused();
  await expect(reel).toHaveAccessibleDescription(/wire feed.*100% full/i);
  await page.getByRole('button', { name: 'Make Paperclip' }).click();
  await expect(reel).toHaveAccessibleDescription(/wire feed.*99\.9% full/i);
  await page.locator('.workshop').click();
  await expect(dialog.getByRole('region')).toHaveAccessibleName('All');
});

test('the tablet lens picks up the purchased motor and restores focus after rotation', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 500 });
  const dialog = await load(page, { ...makeInitialState(19), autoClipperFlag: 1, funds: 50 });
  const drive = page.getByRole('button', { name: 'Inspect drive' });
  const opener = page.locator('.workshop-open');
  await expect(drive).toHaveAccessibleDescription(/hand crank.*1 per stroke/i);
  await page.getByRole('button', { name: /^Buy AutoClipper/ }).click();
  await expect(drive).toHaveAccessibleDescription(/motor capacity.*1\.0\/s/i);
  await opener.focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#inspect-wire')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(drive).toBeFocused();
  await expect(drive).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('region')).toHaveAccessibleName('Drive');
  await expect(dialog.locator('.workshop-motor')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 710 });
  await expect(page.locator('.workshop-details')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(opener).toBeInViewport({ ratio: 1 });
});

test.describe('phone production', () => {
  test.use({ hasTouch: true, reducedMotion: 'no-preference' });

  for (const [width, height] of [[320, 568], [375, 720], [700, 320]]) {
    test(`the live machine sits below both purchases and returns with the tab at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const dialog = await load(page, { ...twin, nextQchip: 2, qChips: [-.25, .619, ...Array(8).fill(0)] });
      const machine = page.locator('.workshop');
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const inPlace = () => machine.evaluate(el => {
        const box = el.getBoundingClientRect();
        const bounds = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        return box.top > bounds('.manufacturing-panel').bottom &&
          box.top >= bounds('.app-header').bottom && box.bottom <= bounds('.section-tabs').top;
      });
      await expect.poll(inPlace).toBe(true);
      await page.getByRole('tab', { name: 'Computing' }).tap();
      await expect(machine).toHaveCount(0);
      await expect(page.locator('.quantum-channel svg')).toHaveCount(10);
      await expect(page.locator('.quantum-trace circle')).toHaveCount(2);
      await expect(page.getByRole('button', { name: 'Quantum Compute' })).toHaveAccessibleDescription(/\+133 ops/);
      await page.getByRole('tab', { name: 'Production' }).tap();
      await expect.poll(inPlace).toBe(true);
      await machine.tap();
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('.workshop-gantry')).toBeVisible();
      await dialog.getByRole('button', { name: 'Close' }).tap();
      await expect.poll(inPlace).toBe(true);
    });
  }
});

for (const [boost, label] of [[1, 'Each cap on the roof'], [1.75, 'Two hoses run from the pump']] as const) {
  test(`the Press notes describe the installed roof fittings at ${boost}×`, async ({ page }) => {
    const dialog = await load(page, { ...makeInitialState(11), clips: 6, megaClipperLevel: 1, megaClipperBoost: boost });
    await page.locator('.workshop').click();
    await dialog.getByRole('button', { name: 'Press', exact: true }).click();
    await expect(dialog.locator('.workshop-hydraulics')).toHaveCount(boost === 1 ? 0 : 1);
    await expect(dialog.locator('.machine-notes')).toContainText(label);
  });
}

test('an open inspection follows the press across rotation and returns to Production', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 710 });
  const dialog = await load(page, twin);
  await page.getByRole('tab', { name: 'Computing' }).click();
  await expect(page.locator('.workshop')).toHaveCount(0);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('.workshop').click();
  const drive = dialog.getByRole('button', { name: 'Drive', exact: true });
  await drive.click();
  await expect(dialog).toContainText('Drive guard');
  await page.setViewportSize({ width: 390, height: 710 });
  await expect(page.locator('.section-tabs [aria-selected=true]')).toHaveText('Production');
  await expect(drive).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  const opener = page.locator('.workshop-open');
  await expect(opener).toBeFocused();
  await expect(opener).toBeInViewport({ ratio: 1 });
  await opener.click();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.section-tabs')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(opener).toBeFocused();
  await expect(opener).toBeInViewport({ ratio: 1 });
});

for (const [width, height] of [[320, 568], [700, 320], [800, 1180], [1280, 860]]) {
  test(`the twin press has readable, scrollable close-ups at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const dialog = await load(page, twin, width === 320 ? 'en-XA' : 'en');
    await page.locator('.workshop').click();
    const parts = dialog.locator('.machine-views button');
    const interior = dialog.locator('.machine-interior');
    await expect(parts).toHaveCount(5);
    const views = new Set();
    for (let i = 0; i < 5; i++) {
      await parts.nth(i).click();
      await expect(parts.nth(i)).toHaveAttribute('aria-pressed', 'true');
      await expect(dialog).toBeInViewport({ ratio: .99 });
      await expect(dialog.locator('.machine-figure')).toBeInViewport({ ratio: .95 });
      const diagram = dialog.locator('.machine-figure svg');
      views.add(await diagram.getAttribute('viewBox'));
      expect(await dialog.evaluate(el => {
        const pane = el.querySelector<HTMLElement>('.machine-interior')!;
        const nodes = el.querySelectorAll<HTMLElement>('button, h2, dd, dt, p');
        return { overflow: pane.scrollWidth > pane.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
          scroll: pane.scrollTop, clipped: Array.from(nodes).filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.innerText) };
      })).toEqual({ overflow: false, scroll: 0, clipped: [] });
      const values = dialog.locator('.machine-readings dd');
      if (width !== 320) {
        if (i === 1) await expect(values.nth(1)).toHaveText('15,750');
        if (i === 2) await expect(dialog).toContainText('Improved AutoClippers');
        if (i === 3) await expect(values).toHaveText(['2', '3', '1,375.0/s']);
        if (i === 4) await expect(values).toHaveText(['250.0 thousand', '2', '4,725.0/s']);
      }
      await interior.evaluate(el => { el.scrollTop = el.scrollHeight; });
      await expect(dialog.locator('.machine-notes > p:last-child, .machine-fittings > :last-child dd')).toBeInViewport();
      await expect(parts.nth(i)).toBeInViewport({ ratio: 1 });
    }
    expect(views.size).toBe(5);
  });
}
