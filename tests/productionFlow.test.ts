import { expect, it } from 'vitest';
import { A } from '../src/game/artifacts';
import { makeInitialState, type GameState } from '../src/game/state';
import { tick } from '../src/game/loop';
import { productionForecast, projectedPower } from '../src/game/systems/space';
import { createSnapshot } from '../src/store/snapshot';
import { loadFixture } from './fixtures';

function workshop(changes: Partial<GameState> = {}): GameState {
  return {
    ...makeInitialState(7), humanFlag: 0, spaceFlag: 1, availableMatter: 1000, acquiredMatter: 0,
    wire: 0, nanoWire: 123, harvesterLevel: 1, wireDroneLevel: 1, factoryLevel: 1,
    factoryRate: 10, harvesterRate: 10, wireDroneRate: 8, powMod: 1, sliderPos: 100,
    ...changes,
  };
}

it('feeds the press from a new delivery before the spool has any stock', () => {
  const state = workshop({ availableMatter: 10000 });
  expect(productionForecast(state)).toMatchObject({ harvest: 1000, winding: 800, requiredWire: 10, wire: 8, clips: 8 });
  for (let i = 0; i < 1000; i++) tick(state);
  expect(state.wire).toBe(0);
  expect(state.clips).toBe(8000);
  expect(state.availableMatter).toBe(0);
  expect(state.acquiredMatter).toBe(2000);
  for (let i = 0; i < 250; i++) tick(state);
  expect(state.clips).toBe(10000);
  expect(productionForecast(state).clips).toBe(0);
});

it('can draw down stored wire while the swarm thinks and respects the minimum input', () => {
  const state = workshop({ sliderPos: 200, wire: 20 });
  expect(productionForecast(state)).toMatchObject({ harvest: 0, winding: 0, requiredWire: 10, wire: 20, clips: 10 });
  state.wire = 0.99;
  expect(productionForecast(state).clips).toBe(0);
  state.wire = 1;
  expect(productionForecast(state).clips).toBe(1);
});

it('uses new discoveries immediately and honors the remaining matter and artifact limits', () => {
  const state = workshop({
    availableMatter: 0, totalMatter: 2000, foundMatter: 1993, probeCount: 1, probeNav: 1, probeSpeed: 0,
  });
  expect(productionForecast(state).clips).toBe(0);
  state.activeArtifacts = [A.ABANDONED_HYPERBOLIC_SOLITON, A.FROTH_RECOVERY, A.QUARK_GLUON_HEART];
  expect(productionForecast(state)).toMatchObject({ available: 7, harvest: 700, winding: 700, clips: 7, requiredWire: 60 });
  tick(state);
  expect(state.clips).toBe(7);
  expect(productionForecast(state).clips).toBe(0);
});

it('matches the grid on the last partial battery and leaves the charge intact', () => {
  const state = workshop({
    spaceFlag: 0, batteryLevel: 1, storedPower: 0.25, farmLevel: 0,
    dronePowerRate: 10, factoryPowerRate: 80, powMod: 1,
  });
  expect(projectedPower(state)).toBe(0.25);
  expect(productionForecast(state)).toMatchObject({ power: .25, harvest: 250, winding: 200, requiredWire: 2.5, clips: 2 });
  expect(state.storedPower).toBe(.25);
  tick(state);
  expect(state.storedPower).toBe(0);
  expect(state.clips).toBe(2);
  expect(productionForecast(state)).toMatchObject({ power: 0, clips: 0 });
});

for (const fixture of ['04-phase2-early.json', '05-phase2-swarm.json', '06-phase3-space.json', '07-phase3-endgame.json']) {
  it(`predicts the actual next delivery without changing ${fixture}`, () => {
    const state = loadFixture(fixture);
    state.randomState = 42;
    state.momentum = 1;
    state.harvesterLevel += .125;
    state.wireDroneLevel += .5;
    state.factoryLevel += .875;
    state.activeArtifacts = [A.EXOTHERMIC_DECOMPOSITION, A.OSCILLONS_ANTI_SUN, A.MICROSTATE_LOOP_CALIBRATOR];
    for (const position of [0, 77, 199, 200, 100]) {
      state.sliderPos = position;
      const before = structuredClone(state);
      const frame = createSnapshot(state);
      const forecast = productionForecast(frame);
      expect(state).toStrictEqual(before);
      expect(frame).toStrictEqual(createSnapshot(before));
      tick(state);
      expect(forecast.harvest).toBe(state.mps);
      expect(forecast.winding).toBe(state.wpps);
      expect(forecast.power).toBe(state.powMod);
      expect(forecast.wire - forecast.clips).toBe(state.wire);
      expect(before.clips + forecast.clips).toBe(state.clips);
    }
  });
}
