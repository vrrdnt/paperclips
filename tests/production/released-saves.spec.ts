import { expect, type Page } from '@playwright/test';
import { test, type Origin } from './installed';
import { readReleasedSave, releasedStages } from '../fixtures';

const records = (page: Page) => page.evaluate(() => ({
  save: localStorage.getItem('upc_v2'),
  previous: localStorage.getItem('upc_v2_backup'),
  theme: localStorage.getItem('paperclips.theme'),
  density: localStorage.getItem('paperclips.density'),
}));

async function checkpoint(page: Page, raw: string) {
  const expected = { save: raw, previous: null, theme: 'paper', density: 'compact' };
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await expect(button('Save game')).toBeVisible();
  expect(await records(page)).toEqual(expected);
  await button('Save game').click();
  await expect(button('Game saved')).toBeVisible();
  expect(await records(page)).toEqual(expected);
}

async function installRelease(page: Page, origin: Origin, raw: string) {
  const context = page.context();
  const savedAt: number = JSON.parse(raw).savedAt;
  // Freeze the game on the same turn across a browser-to-app update.
  await context.addInitScript(now => {
    Date.now = () => now;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
  }, savedAt);
  const { root } = origin;
  await page.setViewportSize({ width: 1280, height: 840 });
  await page.goto(root + 'privacy.html');
  await page.evaluate(raw => {
    localStorage.setItem('upc_v2', raw);
    localStorage.setItem('paperclips.theme', 'paper');
    localStorage.setItem('paperclips.density', 'compact');
  }, raw);
  await page.goto(root);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await checkpoint(page, raw);
  await page.close();
  await origin.stop();

  // Close the server before any installed-app launch. Every restart must
  // work in a new document with only the cached shell and stored progress.
  return async () => {
    const offline = await context.newPage();
    await offline.setViewportSize({ width: 375, height: 720 });
    await offline.goto(root + '?source=app');
    return offline;
  };
}

for (const stage of releasedStages) {
  test(`the installed build keeps a released ${stage} save on first open, save and offline relaunch`, async ({ page, origin }) => {
    const raw = readReleasedSave(stage);
    const launch = await installRelease(page, origin, raw);
    const offline = await launch();
    if (stage === 'market') {
      await offline.getByRole('tab', { name: 'Strategy' }).click();
      await expect(offline.locator('.stock-open')).toHaveCount(5);
      await offline.getByRole('button', { name: /^KIYB,/ }).click();
      const dialog = offline.getByRole('dialog', { name: 'Keene & Irwin Bearings (KIYB)' });
      await expect(dialog).toContainText('Grinds the tiny steel balls');
      await dialog.getByRole('button', { name: 'Close' }).click();
    } else {
      const open = offline.getByRole('button', { name: 'Inspect wire production' });
      await open.click();
      const dialog = offline.getByRole('dialog', { name: 'Wire Production' });
      const mill = dialog.getByRole('img');
      await expect(mill).toHaveAttribute('data-line', stage === 'swarm' ? 'surface' : 'orbit');
      if (stage === 'swarm') {
        await expect(mill.locator('[data-craft="harvester"]')).toHaveCount(2);
        await expect(mill.locator('[data-craft="wire"]')).toHaveCount(2);
        await expect(mill.locator('.workshop-mega')).toHaveCount(2);
        await expect(mill.locator('[data-supply]')).toHaveCount(1);
      } else {
        await expect(mill.locator('[data-platform]')).toHaveCount(1);
        await expect(mill.locator('[data-craft="harvester"], [data-craft="wire"]')).toHaveCount(2);
      }
      await dialog.getByRole('button', { name: 'Press', exact: true }).click();
      await expect(dialog.getByRole('status')).toHaveText(stage === 'swarm' ? /fall into the tray/ : /launch rails/);
      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(open).toBeFocused();
    }
    await checkpoint(offline, raw);
  });
}

const upgrades = [
  { title: /^Opening Book /, id: 223, cost: 10_000, speed: '2×' },
  { title: /^Parallel Modeling /, id: 224, cost: 50_000, speed: '4×' },
];

for (const stage of ['swarm', 'fleet'] as const) {
  test(`offline ${stage} purchases survive restarts without losing the original tournament`, async ({ page, origin }) => {
    const raw = readReleasedSave(stage);
    const launch = await installRelease(page, origin, raw);
    async function openStrategy() {
      const app = await launch();
      await app.getByRole('tab', { name: 'Strategy' }).click();
      return app;
    }
    let app = await openStrategy();
    const round = await app.locator('.tournament-ticks').getAttribute('aria-valuetext');
    if (!round) throw new Error('The released tournament must still be running');
    let save = raw;
    let previous: string | null = null;
    for (const upgrade of stage === 'fleet' ? upgrades : upgrades.slice(0, 1)) {
      await app.getByRole('tab', { name: 'Projects' }).click();
      await app.getByRole('button', { name: upgrade.title }).click();

      // Build the expectation directly from the release bytes. Only Yomi
      // and ownership can change. Ship positions and pending Yomi stay put.
      const expected = JSON.parse(save);
      expected.state.yomi -= upgrade.cost;
      expected.state.projectFlags[upgrade.id] = 1;
      previous = save;
      save = JSON.stringify(expected);
      expect(await records(app)).toMatchObject({ save, previous });
      await app.close();
      app = await openStrategy();
      await expect(app.locator('.modeling-speed')).toContainText(upgrade.speed);
      await expect(app.locator('.tournament-ticks')).toHaveAttribute('aria-valuetext', round);
      expect(await records(app)).toMatchObject({ save, previous });
    }

    // In the fleet save the second purchase displaces the original from both slots.
    // Previewing must be read-only. A confirmed restore keeps the paid run.
    const button = (name: string) => app.getByRole('button', { name, exact: true });
    await button('More actions').click();
    await button('Import save').click();
    await button('Preview pre-update save').click();
    await expect(app.getByRole('textbox', { name: 'Save string', exact: true }))
      .toHaveValue(Buffer.from(raw, 'utf8').toString('base64'));
    expect(await records(app)).toMatchObject({ save, previous });
    await button('Import').click();
    await expect(app.getByRole('dialog')).toHaveCount(0);
    expect(await records(app)).toMatchObject({ save: raw, previous: save });
    await app.close();

    const restored = await openStrategy();
    await expect(restored.locator('.modeling-speed')).toContainText('1×');
    await expect(restored.locator('.tournament-ticks')).toHaveAttribute('aria-valuetext', round);
    expect(await records(restored)).toMatchObject({ save: raw, previous: save });
  });
}
