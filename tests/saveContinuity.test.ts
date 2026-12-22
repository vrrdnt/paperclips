import { expect, it } from 'vitest';
import { fixtureNames, loadFixture } from './fixtures';
import { TICK_MS } from '../src/game/engine';
import { tick } from '../src/game/loop';
import { parseSave, serializeSave, toSaveableState } from '../src/game/saveCodec';
import { runTourney } from '../src/game/tournament';

it.each(fixtureNames)('continues every saved field through repeated reloads in %s', name => {
  const direct = loadFixture(name);
  direct.randomState = 1234;
  if (direct.strategyEngineFlag) expect(runTourney(direct, direct.selectedStrategy)).toBe(true);
  if (name === '06-phase3-space.json') {
    Object.assign(direct, { probeCount: 1e12, drifterCount: 1e10, probeHaz: 10, battleFlag: 1 });
  }
  let elapsed = 0;
  let resumed = structuredClone(direct);
  let battleSaved = false;
  let stocksSaved = false;
  // Straddle 10 and 100 tick events, both tournament payouts and a battle.
  for (const offset of [1, 9, 10, 11, 99, 100, 101, 519, 1599, 1600, 1601, 2501, 6399, 6400, 6401]) {
    const savedAt = 1000 + offset * TICK_MS;
    for (; elapsed < offset; elapsed++) {
      tick(direct);
      tick(resumed);
    }
    battleSaved ||= resumed.battles.length > 0;
    stocksSaved ||= resumed.stocks.length > 0;
    const loaded = parseSave(serializeSave(resumed, savedAt));
    expect(loaded.savedAt).toBe(savedAt);
    resumed = loaded.state;
    // The log is reconstructed on load. Every persisted field, including
    // random state, pending payouts and ship positions, must still agree.
    expect(toSaveableState(resumed), `after ${offset} ticks`).toStrictEqual(toSaveableState(direct));
  }
  if (name === '03-phase1-late.json') expect(stocksSaved).toBe(true);
  if (name === '06-phase3-space.json') expect(battleSaved).toBe(true);
});
