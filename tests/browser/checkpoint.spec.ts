import { openGame } from './openGame';
import { expect, test } from '@playwright/test';
import { makeInitialState } from '../../src/game/state';
import { serializeSave } from '../../src/game/saveCodec';
import { runTourney } from '../../src/game/tournament';

test('a legacy backup between runs previews and saves only its playable destination', async ({ page }) => {
  const previous = serializeSave({ ...makeInitialState(7), clips: 42 }, 1789200000000);
  const pending = {
    ...makeInitialState(9), clips: 99999, resetFlag: 1, prestigeU: 2, prestigeS: 1,
    completedMapCells: ['1:1', '3:2'], projectFlags: { 222: 1 },
  };
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(previous => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    if (!localStorage.getItem('upc_v2')) localStorage.setItem('upc_v2', previous);
  }, previous);
  await openGame(page);
  const count = page.locator('.header-clip-number');
  await expect(count).toHaveText('42');
  const records = () => page.evaluate(() => [localStorage.getItem('upc_v2'), localStorage.getItem('upc_v2_backup')]);
  const before = await records();
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('More actions').click();
  await button('Import save').click();
  const field = page.getByRole('textbox', { name: 'Save string', exact: true });
  await field.fill(Buffer.from(previous).toString('base64'));
  await expect(field).toHaveAccessibleDescription(/resume World 1, Simulation 1.*new clip count will be 42/);
  const file = page.getByLabel('Choose backup file');
  await file.setInputFiles({
    name: 'between-runs.txt', mimeType: 'text/plain', buffer: Buffer.from(Buffer.from(JSON.stringify(pending)).toString('base64')),
  });
  await expect(file).toHaveAccessibleDescription(/new run.*World 3, Simulation 2 with 0 clips/);
  await expect(field).toHaveAccessibleDescription(/replaces your current game.*new run/);
  await expect(count).toHaveText('42');
  expect(await records()).toEqual(before);
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(page.locator('#import-status')).toBeInViewport({ ratio: 1 });
  await expect(button('Cancel')).toBeInViewport({ ratio: 1 });
  await expect(button('Import')).toBeInViewport({ ratio: 1 });
  await button('Import').click();
  await expect(count).toHaveText('0');
  await expect(button('Artifact map')).toBeVisible();
  const [primary, backup] = await records();
  expect(JSON.parse(primary!).state).toMatchObject({ clips: 0, prestigeU: 2, prestigeS: 1, completedMapCells: ['1:1', '3:2'] });
  expect(backup).toBe(before[0]);
  await page.reload();
  await expect(button('Artifact map')).toBeVisible();
  await expect(count).toHaveText('0');
  expect(await records()).toEqual([primary, backup]);
});

test('a damaged game clock falls back before scheduled sales and refuses invalid replacements', async ({ page }) => {
  const savedAt = 1789200000000;
  const state = { ...makeInitialState(7), ticks: 99, clips: 42, income: 13, prevIncome: 10, incomeTracker: [4] };
  const backup = serializeSave(state, savedAt);
  const damaged = JSON.stringify({ ...JSON.parse(backup), state: { ...state, ticks: 9.5, clips: 999 } });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(({ savedAt, backup, damaged }) => {
    Date.now = () => savedAt;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    if (!localStorage.getItem('upc_v2')) {
      localStorage.setItem('upc_v2', damaged);
      localStorage.setItem('upc_v2_backup', backup);
    }
  }, { savedAt, backup, damaged });
  await openGame(page);
  const records = () => page.evaluate(() => [localStorage.getItem('upc_v2'), localStorage.getItem('upc_v2_backup')]);
  const count = page.locator('.header-clip-number');
  await expect(count).toHaveText('42');
  // The development StrictMode cleanup pauses and saves the recovered run.
  // Its first write must repair the primary without rotating the bad clock.
  expect(await records()).toEqual([backup, backup]);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('More actions').click();
  await button('Import save').click();
  const field = page.getByRole('textbox', { name: 'Save string' });
  await field.fill(Buffer.from(damaged).toString('base64'));
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription(/game clock.*earlier backup/);
  await button('Import').click();
  await expect(field).toBeFocused();
  const brokenStock = { ...state, clips: 808, stocks: [{ symbol: 'ABC', price: 1e308, amount: 2, val: 0 }] };
  const file = page.getByLabel('Choose backup file');
  await file.setInputFiles({
    name: 'stocks.txt', mimeType: 'text/plain', buffer: Buffer.from(Buffer.from(JSON.stringify(brokenStock)).toString('base64')),
  });
  await expect(file).toHaveAccessibleDescription(/portfolio.*earlier backup/);
  await expect(page.locator('#import-status')).toBeInViewport({ ratio: 1 });
  await button('Import').click();
  await expect(field).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(count).toHaveText('42');
  expect(await records()).toEqual([backup, backup]);
  await page.evaluate(async () => {
    const runtime = '/src/game/runtime.ts', loop = '/src/game/loop.ts';
    const { game } = await import(runtime);
    (await import(loop)).tick(game.state);
    game.save();
  });
  const [primary, previous] = await records();
  expect(previous).toBe(backup);
  expect(JSON.parse(primary!).state).toMatchObject({ ticks: 100, clips: 42, incomeTracker: [4, 3], avgRev: 3.5 });
  await page.reload();
  await expect(count).toHaveText('42');
  expect(await records()).toEqual([primary, backup]);
});

test('a broken tournament cannot silently displace a recoverable save or its payout', async ({ page }) => {
  const state = Object.assign(makeInitialState(7), {
    strategyEngineFlag: 1, operations: 1000, standardOps: 1000, clips: 42, yomi: 123,
  });
  expect(runTourney(state, 'RANDOM')).toBe(true);
  const reward = state.currentTournament!.pendingYomi;
  expect(reward).toBeGreaterThan(0);
  state.currentTournament!.ticksRemaining = 1;
  const backup = serializeSave(state, 1789200000000);
  const broken = JSON.stringify({
    ...state, clips: 999, currentTournament: { ...state.currentTournament, baseYomi: null },
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(({ broken, backup }) => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    if (!localStorage.getItem('upc_v2')) {
      localStorage.setItem('upc_v2', broken);
      localStorage.setItem('upc_v2_backup', backup);
    }
  }, { broken, backup });
  await openGame(page);
  await expect(page.locator('.header-clip-number')).toHaveText('42');
  const records = () => page.evaluate(() => [localStorage.getItem('upc_v2'), localStorage.getItem('upc_v2_backup')]);
  const before = await records();
  expect(before[1]).toBe(backup);
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('button', { name: 'Import save', exact: true }).click();
  const field = page.getByRole('textbox', { name: 'Save string', exact: true });
  await field.fill(Buffer.from(broken).toString('base64'));
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription(/Invalid tournament/);
  await page.keyboard.press('Escape');
  expect(await records()).toEqual(before);
  await page.evaluate(async () => {
    const runtime = '/src/game/runtime.ts', loop = '/src/game/loop.ts';
    const { game } = await import(runtime);
    const { tick } = await import(loop);
    tick(game.state);
    tick(game.state);
    game.save();
  });
  await page.reload();
  await page.locator('#section-tab-Strategy').click();
  await expect(page.locator('.tournament-standings [data-played]')).toContainText('RANDOM');
  expect(JSON.parse((await records())[0]!).state.yomi).toBe(123 + reward);
});

for (const action of ['Export save', 'Download backup']) {
  test(`${action} reports a failed calculation without replacing either checkpoint`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('download', file => errors.push(file.suggestedFilename()));
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(() => {
      Date.now = () => 1789200000000;
      window.setInterval = (() => 0) as unknown as typeof window.setInterval;
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {
        document.body.dataset.copied = 'true';
      } } });
    });
    await openGame(page);
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await expect(button('Save game')).toBeVisible();
    const checkpoints = () => page.evaluate(() => [localStorage.getItem('upc_v2'), localStorage.getItem('upc_v2_backup')]);
    await page.evaluate(async () => {
      const path = '/src/game/runtime.ts';
      const { game } = await import(path);
      game.state.clips = 23;
      game.save();
      game.state.clips = 42;
      game.save();
      game.state.avgRev = NaN;
      window.scrollTo(0, document.body.scrollHeight);
    });
    const before = await checkpoints();
    expect(before.map(raw => JSON.parse(raw!).state.clips)).toEqual([42, 23]);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100);
    await button('More actions').click();
    await button(action).click();
    const warning = page.getByRole('alert');
    await expect(warning).toContainText('invalid value');
    await expect(warning).toBeInViewport({ ratio: 1 });
    await expect(button('Save game')).toHaveAccessibleDescription(/invalid value/);
    await expect(warning.getByRole('button')).toHaveCount(0);
    await expect(page.locator('body')).not.toHaveAttribute('data-copied');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: 'Save copied' })).toHaveCount(0);
    expect(await warning.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    expect(await checkpoints()).toEqual(before);
    await page.reload();
    await expect(button('Save game')).toBeVisible();
    await expect(page.locator('.header-clip-number')).toHaveText('42');
    await expect(warning).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

for (const fallback of [false, true]) {
  test(`large Unicode backups use the established bytes with ${fallback ? 'legacy' : 'default'} Base64`, async ({ page }) => {
    const state = makeInitialState(7);
    state.threnodyDisplayTitle = 'Dürnstein — 星 🎵'.repeat(8000);
    const expected = Buffer.from(serializeSave(state, 0), 'utf8').toString('base64');
    const wrapped = expected.replace(/=+$/, '').replace(/.{76}/g, '$&\r\n');
    if (fallback) {
      await page.addInitScript(() => {
        Reflect.deleteProperty(Uint8Array, 'fromBase64');
        Reflect.deleteProperty(Uint8Array.prototype, 'toBase64');
      });
    }
    await openGame(page);
    const outcome = await page.evaluate(async ({ state, wrapped }) => {
      const path = '/src/game/saveCodec.ts';
      const { exportSave, importSave } = await import(path);
      let rejected = false;
      try { importSave('/w=='); } catch { rejected = true; }
      const encoded = exportSave(state);
      return {
        fallback: !('fromBase64' in Uint8Array || 'toBase64' in Uint8Array.prototype),
        preserved: importSave(wrapped).threnodyDisplayTitle === state.threnodyDisplayTitle,
        matched: importSave(encoded).threnodyDisplayTitle === state.threnodyDisplayTitle,
        encoded, rejected,
      };
    }, { state, wrapped });
    if (fallback) expect(outcome.fallback).toBe(true);
    expect(outcome.encoded === expected).toBe(true);
    expect(outcome.matched && outcome.preserved && outcome.rejected).toBe(true);
  });
}
