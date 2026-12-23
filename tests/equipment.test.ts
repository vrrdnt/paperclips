import { describe, expect, it } from 'vitest';
import { makeBattery, makeFarm, makeHarvester, makeWireDrone } from '../src/game/actions';
import { equipmentBatches } from '../src/game/equipment';
import { makeInitialState } from '../src/game/state';
import { loadFixture } from './fixtures';

const builds = [
  ['farm', makeFarm, 2.78, 100_000_000],
  ['battery', makeBattery, 2.54, 10_000_000],
  ['harvester', makeHarvester, 2.25, 1_000_000],
  ['wireDrone', makeWireDrone, 2.25, 1_000_000],
] as const;

for (const [kind, build, power, scale] of builds) {
  describe(kind, () => {
    const level = `${kind}Level` as const;
    const cost = `${kind}Cost` as const;
    const bill = `${kind}Bill` as const;
    it('retains the saved first price and the original price curve', () => {
      const state = loadFixture('05-phase2-swarm.json');
      state.unusedClips = 1e25;
      const first = state[cost];
      const start = state[level];
      const billed = state[bill];
      build(state);
      expect(state[bill]).toBe(billed + first);
      expect(state[level]).toBe(start + 1);
      expect(state[cost]).toBe(Math.pow(start + 2, power) * scale);
    });
    it.each(['new', 'existing'])('quotes match actual per-unit deductions on a %s run', run => {
      const state = run === 'new' ? makeInitialState(123) : loadFixture('05-phase2-swarm.json');
      const quotes = equipmentBatches(kind, state[level], state[cost]);
      expect(quotes.map(quote => quote.quantity)).toEqual([10, 100, 1000]);
      for (const { quantity, cost: total, canAfford } of quotes) {
        const purchased = { ...state, unusedClips: 1e25, [bill]: 0 };
        build(purchased, quantity);
        expect(purchased[bill]).toBe(total);
        for (const factor of [0.8, 1 - 2 * Number.EPSILON, 1, 1 + 2 * Number.EPSILON, 1.1]) {
          const budget = total * factor;
          const check = { ...state, unusedClips: budget };
          build(check, quantity);
          expect(canAfford(budget)).toBe(check[level] === state[level] + quantity);
        }
      }
    });
  });
}
