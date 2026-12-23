import { expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { fixtureNames, loadFixture, readReleasedSave, releasedStages } from './fixtures';
import { TICK_MS } from '../src/game/engine';
import { tick } from '../src/game/loop';
import { parseSave, serializeSave, toSaveableState } from '../src/game/saveCodec';
import { runTourney } from '../src/game/tournament';
import { updateProjects } from '../src/game/projects';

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

// Produced with the released engine at 9d2d39a, not the parser under test.
// All three checkpoints are mid-tournament. Advance through the first
// payout, then compare the complete record including its timestamp.
const continued = {
  market: '0a12109bf917fbf20cbd5d0fd23b3223baa5258499c69576f9f4b230e0b54b50',
  swarm: '6da68a71b78b0614678dd914facd6b7280b3b784e3b0fda854d513b24843aa84',
  fleet: '15245f61e5b78022ac8a27df6d3d36f64c156e732693a1f9b551e8d119717da3',
};

it.each(releasedStages)('opens the released %s checkpoint and continues exactly through payout', stage => {
  const raw = readReleasedSave(stage);
  const { state, savedAt } = parseSave(raw);
  updateProjects(state);
  expect(serializeSave(state, savedAt)).toBe(raw);
  expect(state.currentTournament?.pendingYomi).toBeGreaterThan(0);
  expect(state.currentTournament?.ticksRemaining).toBeLessThan(6401);

  for (let i = 0; i < 6401; i++) tick(state);
  const next = serializeSave(state, savedAt + 64010);
  const hash = createHash('sha256').update(next).digest('hex');
  expect(hash).toBe(continued[stage]);
});
