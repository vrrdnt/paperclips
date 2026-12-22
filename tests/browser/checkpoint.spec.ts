import { expect, test } from '@playwright/test';
import { makeInitialState } from '../../src/game/state';
import { serializeSave } from '../../src/game/saveCodec';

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
    await page.goto('/');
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
    await page.goto('/');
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
