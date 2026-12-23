import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openGame } from './openGame';

async function openStage(page: Page, file: string, width = 390) {
  const save = JSON.parse(readFileSync('dev-saves/' + file + '.json', 'utf8'));
  await page.setViewportSize({ width, height: 720 });
  await page.addInitScript(state => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    if (!localStorage.getItem('upc_v2')) localStorage.setItem('upc_v2', JSON.stringify(state));
  }, save);
  await openGame(page);
}

async function openSettings(page: Page) {
  await page.locator('[data-header-actions]').click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Settings', exact: true });
  await expect(dialog).toBeVisible();
  return dialog;
}

test('display choices preserve the save, survive reload and keep text controls reachable', async ({ page }) => {
  await openStage(page, '06-phase3-space', 320);
  const save = () => page.evaluate(async () => {
    const runtime = '/src/game/runtime.ts', codec = '/src/game/saveCodec.ts';
    return (await import(codec)).serializeSave((await import(runtime)).game.state, 42);
  });
  await expect(page.locator('.clip-mass')).toContainText('the Moon');
  const before = await save();
  const dialog = await openSettings(page);
  await dialog.getByRole('checkbox', { name: 'Graphics' }).uncheck();
  await dialog.getByRole('checkbox', { name: 'Reduce motion' }).check();
  await dialog.getByRole('checkbox', { name: 'Higher contrast' }).check();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-header-actions]')).toBeFocused();
  expect(await save()).toBe(before);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-high-contrast');
  await expect(page.locator('html')).toHaveAttribute('data-reduce-motion');
  await expect(page.locator('.drone-line, .flight-scene, .swarm-relay, .probe-print, .combat-canvas')).toHaveCount(0);
  await expect(page.locator('.clip-mass')).toContainText('the Moon');
  await page.locator('.wire-open').click();
  await expect(page.locator('.wire-inspection .machine-readings')).toBeVisible();
  await expect(page.locator('.drone-line')).toHaveCount(0);
  await page.goBack();
  await page.getByRole('tab', { name: 'Fleet' }).click();
  await expect(page.locator('.cruise-speed')).toBeVisible();
  await page.locator('.probe-inspect').click();
  await expect(page.locator('.probe-inspector select')).toBeVisible();
  await page.goBack();
  const restored = await openSettings(page);
  await restored.getByRole('checkbox', { name: 'Graphics' }).check();
  await page.keyboard.press('Escape');
  await expect(page.locator('.flight-scene')).toHaveAttribute('data-moving', 'false');
  await expect(page.locator('.probe-print')).toBeVisible();
});

test('flight reuses the fitted probe, changes speed, and parks when the player leaves Fleet', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openStage(page, '06-phase3-space');
  const fleet = page.getByRole('tab', { name: 'Fleet' });
  await fleet.click();
  const scene = page.locator('.flight-scene');
  const display = page.locator('.cruise-speed .stat-value');
  const update = (colonized: number, probeSpeed: number, probeCount = 100) =>
    page.evaluate(async args => {
      const runtime = '/src/game/runtime.ts';
      const { game } = await import(runtime);
      Object.assign(game.state, args, { probeNav: 1, drifterCount: 4 });
      game.publish();
    }, { colonized, probeSpeed, probeCount });
  await update(0, 1);
  await expect(display).toHaveText('0.0020 c');
  await expect(scene).toHaveAttribute('data-moving', 'true');
  for (const body of ['planet', 'star', 'pulsar', 'asteroid', 'black-hole', 'drifter']) {
    await expect(scene.locator('[data-body="' + body + '"]').first()).toBeAttached();
  }
  const module = scene.locator('[data-flight-module="probeSpeed"]');
  await expect(module).toHaveAttribute('data-level', '1');
  await update(80, 4);
  await expect(module).toHaveAttribute('data-level', '4');
  await expect(page.locator('.probe-print [data-probe-part="probeSpeed"]')).toHaveAttribute('data-level', '4');
  const layer = scene.locator('.flight-strip').first();
  await expect.poll(() => layer.evaluate(el => el.getAnimations()[0]?.playbackRate)).toBeGreaterThan(1);
  await page.getByRole('tab', { name: 'Production' }).click();
  await expect(scene).toHaveAttribute('data-moving', 'false');
  await fleet.click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(scene).toHaveAttribute('data-moving', 'false');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await update(100, 1);
  await expect(display).toHaveText('20,000 c');
  await expect(scene).toHaveAttribute('data-region', 'complete');
  await update(70, 0);
  await expect(display).toHaveText('0 c');
  await update(10, 2, 0);
  await expect(display).toHaveText('0 c');
  await expect(scene).toHaveAttribute('data-moving', 'false');
});

test('swarm hardware changes between stages and the balance selects work or multiplication', async ({ page }) => {
  await openStage(page, '05-phase2-swarm');
  await page.getByRole('tab', { name: 'Computing' }).click();
  const drawing = page.locator('.swarm-relay');
  await expect(drawing).toHaveAttribute('data-swarm', 'drone');
  const slider = page.locator('.swarm-balance-slider');
  await slider.fill('0');
  await expect(drawing.locator('[data-work]')).toHaveAttribute('data-work', 'true');
  await expect(drawing.locator('[data-thinking]')).toHaveAttribute('data-thinking', 'false');
  await slider.fill('200');
  await expect(drawing.locator('[data-work]')).toHaveAttribute('data-work', 'false');
  await expect(drawing.locator('[data-thinking]')).toHaveAttribute('data-thinking', 'true');
  await page.evaluate(async () => {
    const runtime = '/src/game/runtime.ts';
    const { game } = await import(runtime);
    game.state.spaceFlag = 1;
    game.publish();
  });
  await expect(drawing).toHaveAttribute('data-swarm', 'probe');
});

test('active effects retire with equipment and show only the current upgrade tier', async ({ page }) => {
  await openStage(page, '06-phase3-space');
  await page.getByRole('tab', { name: 'Projects' }).click();
  const panel = page.locator('.active-effects');
  await panel.locator('summary').press('Enter');
  await expect(panel).toContainText('Upgraded Factories');
  await expect(panel).not.toContainText('Improved AutoClippers');
  await expect(panel).not.toContainText('Momentum');
  await page.evaluate(async () => {
    const runtime = '/src/game/runtime.ts';
    const { game } = await import(runtime);
    Object.assign(game.state.projectFlags, { 223: 1, 224: 1 });
    game.state.activeArtifacts = ['graphene-shell', 'martingales-demon'];
    game.publish();
  });
  await expect(panel).toContainText('Parallel Modeling');
  await expect(panel).toContainText('4× speed');
  await expect(panel).not.toContainText('Opening Book');
  await expect(panel.locator('[data-effect="graphene-shell"]')).toBeVisible();
  await expect(panel.locator('[data-effect="martingales-demon"]')).toHaveCount(0);
  await panel.locator('summary').press('Space');
  await expect(panel.locator('dl')).toBeHidden();
});
