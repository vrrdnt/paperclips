import { expect, type Page } from '@playwright/test';
import { makeInitialState, type GameState } from '../../src/game/state';
import { openGame } from './openGame';

export async function openPausedWorkshop(page: Page, changes: Partial<GameState> = {}) {
  const now = 1789200000000;
  await page.clock.install({ time: new Date(now) });
  await page.clock.pauseAt(new Date(now + 60_000));
  await page.addInitScript(({ now, state }) => {
    Date.now = () => now;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    localStorage.setItem('upc_v2', JSON.stringify(state));
  }, { now, state: { ...makeInitialState(17), funds: 100, ...changes } });
  await openGame(page);
  await expect(page.locator('.workshop')).toBeVisible();
  // The page may start a few milliseconds into a virtual frame. Align
  // the stroke with the next 16 ms frame so every sample has the same age.
  const elapsed = await page.evaluate(() => performance.now() % 16);
  await page.clock.runFor(16 - elapsed);
}
