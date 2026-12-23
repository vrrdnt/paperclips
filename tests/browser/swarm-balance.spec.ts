import { openGame } from './openGame';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

async function load(page: Page, file: string, density = 'auto') {
  const save = { ...JSON.parse(readFileSync(`dev-saves/${file}`, 'utf8')), sliderPos: 80 };
  await page.addInitScript(({ save, density }) => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(save));
    localStorage.setItem('paperclips.density', density);
  }, { save, density });
  await openGame(page);
  await expect(page.locator('.app-body')).toBeVisible();
  const computing = page.getByRole('tab', { name: 'Computing', exact: true });
  if (await computing.isVisible()) await computing.click();
}

async function balance(page: Page) {
  return page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    return (await import(path)).game.state.sliderPos;
  });
}

async function publish(page: Page, fields: Record<string, unknown>) {
  await page.evaluate(async fields => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    Object.assign(game.state, fields);
    game.publish();
  }, fields);
}

for (const file of ['05-phase2-swarm.json', '06-phase3-space.json']) {
  test(`both stations keep moving at their allocated rates after release in ${file}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await load(page, file);
    const control = page.locator('.swarm-panel').getByRole('slider');
    const relay = page.locator('.swarm-relay');
    await relay.scrollIntoViewIfNeeded();
    const belt = relay.locator('[stroke-dashoffset]');
    const matrix = relay.locator('[data-thinking]');
    await control.fill('50');
    await publish(page, { ticks: 0 });
    const start = Number(await matrix.getAttribute('data-cell'));
    const tool = relay.locator('[data-work] g[transform^="rotate"], [data-work] g g[transform]').first();
    const initial = await tool.getAttribute('transform');
    await publish(page, { ticks: 50 });
    await expect(belt).toHaveAttribute('stroke-dashoffset', '-2.25');
    await expect(matrix).toHaveAttribute('data-cell', String((start + 1) % 9));
    await expect(tool).not.toHaveAttribute('transform', initial!);

    await control.fill('150');
    await publish(page, { ticks: 100 });
    await expect(belt).toHaveAttribute('stroke-dashoffset', '-3');
    await expect(matrix).toHaveAttribute('data-cell', String((start + 4) % 9));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(belt).toHaveAttribute('stroke-dashoffset', '0');
    const still = await relay.innerHTML();
    await publish(page, { ticks: 150 });
    expect(await relay.innerHTML()).toBe(still);
  });
}

test('swarm gift estimate follows focus and artifacts without waiting for a tick', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await load(page, '06-phase3-space.json');
  const panel = page.locator('.swarm-panel');
  const control = panel.getByRole('slider');
  const progress = panel.getByRole('meter', { name: 'Next swarm gift' });
  await control.fill('50');
  await expect(progress).toHaveAttribute('aria-valuenow', '36');
  await expect(progress).toHaveAttribute('aria-valuetext', '36% complete. +3 in about 1m 56s');
  await expect(panel.locator('.swarm-balance-work')).toHaveText('Work 75%');
  await control.fill('100');
  await expect(panel).toContainText('+6 in about 58s');
  await publish(page, { activeArtifacts: ['true-lexicon'] });
  await expect(panel).toContainText('+6 in about 10s');
  await control.press('Home');
  await expect(progress).toHaveAttribute('aria-valuetext', '36% complete. Gifts paused');
  await expect(panel).toContainText('Move toward Think');
  await expect(panel).not.toContainText('in about');
  await publish(page, { giftCountdown: 0 });
  await expect(progress).toHaveAttribute('aria-valuetext', '100% complete. +1 ready');
});

test('swarm recovery charges once and retires at the correct dismantling step', async ({ page }) => {
  await load(page, '05-phase2-swarm.json');
  const panel = page.locator('.swarm-panel');
  await publish(page, { creativity: 50000, yomi: 25000, boredomFlag: 1, disorgFlag: 1 });
  for (const name of ['Synchronize (5,000 yomi)', 'Entertain (10,000 creat)']) {
    const action = panel.getByRole('button', { name, exact: true });
    await expect(action).toBeEnabled();
    await action.evaluate(button => {
      // Two queued activations from the same rendering of the control.
      (button as HTMLButtonElement).click();
      (button as HTMLButtonElement).click();
    });
    await expect(action).toHaveCount(0);
  }
  expect(await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { yomi, creativity, entertainCost } = (await import(path)).game.state;
    return { yomi, creativity, entertainCost };
  })).toEqual({ yomi: 20000, creativity: 40000, entertainCost: 20000 });
  await expect(panel).toContainText('Active');
  await publish(page, { dismantle: 2, endTimer2: 50, boredomFlag: 1 });
  await expect(panel.getByRole('meter')).toHaveCount(0);
  await expect(panel.getByRole('button')).toHaveText('Entertain (20,000 creat)');
  await publish(page, { endTimer2: 100 });
  await expect(panel.getByRole('button')).toHaveCount(0);
  await expect(panel.getByRole('slider')).toBeVisible();
  await publish(page, { endTimer2: 150 });
  await expect(panel).toHaveCount(0);
});

test('swarm labels and instrument fit a narrow translated phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(() => {
    localStorage.setItem('paperclips.theme', 'amber');
    localStorage.setItem('paperclips.locale', 'en-XA');
  });
  await load(page, '05-phase2-swarm.json', 'comfortable');
  await page.locator('#section-tab-Computing').click();
  const panel = page.locator('.swarm-panel');
  const control = panel.getByRole('slider');
  await expect(panel.locator('svg.swarm-relay')).toHaveAttribute('aria-hidden', 'true');
  await publish(page, { harvesterLevel: 1e16, wireDroneLevel: 1e16 });
  for (const position of ['0', '101', '200']) {
    await control.fill(position);
    expect(await panel.evaluate(el => {
      const card = el.getBoundingClientRect();
      // Inline amounts have no clientWidth in Firefox. Check each rendered line.
      const lines = Array.from(el.querySelectorAll('div, span, strong, svg, input'))
        .flatMap(child => Array.from(child.getClientRects()));
      return el.scrollWidth === el.clientWidth &&
        lines.every(line => line.left >= card.left && line.right <= card.right);
    })).toBe(true);
    await expect(control).toHaveValue(position);
  }
  expect(await page.evaluate(() => innerWidth)).toBe(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

for (const density of ['auto', 'compact', 'comfortable']) {
  for (const [device, width, height, touch] of [
    ['phone', 320, 700, true], ['tablet', 1000, 768, true], ['desktop', 1280, 900, false],
  ] as const) {
    for (const [swarm, file] of [
      ['Drone', '05-phase2-swarm.json'], ['Probe', '06-phase3-space.json'],
    ] as const) {
      test(`${swarm} focus stays a keyboard-accessible slider: ${density} ${device}`, async ({ browser }) => {
        const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
        const page = await context.newPage();
        await load(page, file, density);
        const control = page.getByRole('slider', { name: 'Swarm work vs think balance' });
        await expect(page.getByText(`${swarm} focus`, { exact: true })).toBeVisible();
        await expect(control).toHaveValue('80');
        await expect(control).toHaveAttribute('aria-valuetext', 'Work 60%, Think 40%');
        await expect(page.locator('.swarm-balance .slider-mobile-control')).toHaveCount(0);
        const box = await control.boundingBox();
        if (touch || density === 'comfortable') expect(box!.height).toBeGreaterThanOrEqual(density === 'compact' ? 40 : 48);
        await control.focus();
        await page.keyboard.press('ArrowRight');
        await expect(control).toBeFocused();
        await expect(control).toHaveCSS('outline-style', 'solid');
        await expect(control).toHaveValue('81');
        await expect(control).toHaveAttribute('aria-valuetext', 'Work 59.5%, Think 40.5%');
        await control.blur();
        await expect(control).not.toBeFocused();
        await expect(control).toHaveCSS('outline-style', 'none');
        await control.focus();
        expect(await balance(page)).toBe(81);
        await page.keyboard.press('Home');
        await expect(control).toHaveValue('0');
        expect(await balance(page)).toBe(0);
        await expect(page.locator('.swarm-balance')).toHaveAttribute('data-focus', 'work');
        await page.keyboard.press('End');
        await expect(control).toHaveValue('200');
        expect(await balance(page)).toBe(200);
        await expect(page.locator('.swarm-balance')).toHaveAttribute('data-focus', 'think');
        await control.fill('100');
        expect(await balance(page)).toBe(100);
        await expect(page.locator('.swarm-balance')).toHaveAttribute('data-focus', 'balanced');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await context.close();
      });
    }
  }
}

test('touch dragging, cancellation, section changes, and rotation retain the balance', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await load(page, '06-phase3-space.json');
  const control = page.getByRole('slider', { name: 'Swarm work vs think balance' });
  await control.scrollIntoViewIfNeeded();
  const box = (await control.boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const start = { x: box.x + 10 + (box.width - 20) * .4, y: box.y + box.height / 2 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
  for (let i = 1; i <= 5; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + i * (box.width - 20) * .08, y: start.y }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const dragged = await balance(page);
  expect(dragged).toBeGreaterThanOrEqual(155);
  expect(dragged).toBeLessThanOrEqual(165);
  await expect(control).toHaveValue(String(dragged));
  await expect(page.locator('.swarm-balance')).toHaveAttribute('data-focus', 'think');
  await page.getByRole('tab', { name: 'Production', exact: true }).click();
  await page.getByRole('tab', { name: 'Computing', exact: true }).click();
  await expect(control).toHaveValue(String(dragged));
  await page.setViewportSize({ width: 844, height: 390 });
  await control.scrollIntoViewIfNeeded();
  await expect(control).toHaveValue(String(dragged));
  const rotated = (await control.boundingBox())!;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rotated.x + rotated.width / 2, y: rotated.y + rotated.height / 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await page.evaluate(async () => {
    const path = '/src/game/runtime.ts';
    const { game } = await import(path);
    game.state.sliderPos = 40;
    game.publish();
  });
  await expect(control).toHaveValue('40');
  await expect(page.locator('.swarm-balance')).toHaveAttribute('data-focus', 'work');
  await context.close();
});
