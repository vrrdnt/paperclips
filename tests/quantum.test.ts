import { expect, it } from 'vitest';
import { makeInitialState } from '../src/game/state';
import { A } from '../src/game/artifacts';
import { qComp } from '../src/game/actions';
import { quantumOutput } from '../src/game/systems/computing';

it('shows no yield before the first photonic chip', () => {
  const state = makeInitialState();
  expect(quantumOutput(state)).toEqual({ potential: 0, coherence: 0 });
  qComp(state);
  expect(state.standardOps).toBe(0);
});

it.each([
  { amplitude: .501, artifacts: [], expected: 181 },
  { amplitude: -.501, artifacts: [], expected: -180 },
  { amplitude: -.501, artifacts: [A.EVERETTS_MIRROR], expected: 180 },
  { amplitude: .501, artifacts: [A.RECURSIVE_ARTHUR_MERLIN], expected: 1086 },
  { amplitude: -.501, artifacts: [A.RECURSIVE_ARTHUR_MERLIN], expected: -1080 },
  { amplitude: -.501, artifacts: [A.RECURSIVE_ARTHUR_MERLIN, A.EVERETTS_MIRROR], expected: 1080 },
])('rounds before applying bonuses for $amplitude with $artifacts', ({ amplitude, artifacts, expected }) => {
  const state = makeInitialState();
  state.nextQchip = 1;
  state.qChips[0] = amplitude;
  state.activeArtifacts = artifacts;
  state.memory = 5;
  state.standardOps = 2000;
  const before = structuredClone(state);
  expect(quantumOutput(state)).toEqual({ potential: expected, coherence: expected < 0 ? 0 : .501 });
  expect(state).toEqual(before);
  qComp(state);
  expect(state.standardOps).toBe(2000 + expected);
  expect(state.operations).toBe(state.standardOps);
});

it('keeps the original temporary-ops damper when a pulse exceeds memory', () => {
  const state = makeInitialState();
  state.nextQchip = 1;
  state.qChips[0] = 1;
  state.memory = 2;
  state.standardOps = 1980;
  state.tempOps = 100;
  expect(quantumOutput(state).potential).toBe(360);
  qComp(state);
  expect(state.standardOps).toBe(2000);
  expect(state.tempOps).toBe(140);
  expect(state.operations).toBe(2140);
});
