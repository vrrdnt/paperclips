import { describe, expect, it } from 'vitest';
import { entertainSwarm, setSlider, synchSwarm } from '../src/game/actions';
import { A } from '../src/game/artifacts';
import { hydrateGameState } from '../src/game/hydrate';
import { makeInitialState, type GameState } from '../src/game/state';
import { acquireMatter, processMatter } from '../src/game/systems/space';
import { swarmForecast, tickSwarm } from '../src/game/systems/swarm';

function swarm(changes: Partial<GameState> = {}): GameState {
  return {
    ...makeInitialState(7), humanFlag: 0, swarmFlag: 1, powMod: 1,
    harvesterLevel: 100, wireDroneLevel: 100, availableMatter: 1e25, sliderPos: 100,
    ...changes,
  };
}

describe('swarm focus', () => {
  it('predicts the next payout including the release tick, independent of stale rates and countdowns', () => {
    for (const size of [2, 200, 1e6]) {
      for (const position of [1, 50, 99, 100, 101, 200]) {
        for (const activeArtifacts of [[], [A.TRUE_LEXICON]]) {
          const s = swarm({
            harvesterLevel: size / 2, wireDroneLevel: size / 2, activeArtifacts,
            giftBits: 124900, giftBitGenerationRate: 1000, giftCountdown: 89000,
          });
          setSlider(s, position);
          const forecast = swarmForecast(s);
          expect(forecast.percent).toBe(99);
          expect(forecast.ticks).toBeGreaterThan(1);
          let elapsed = 0;
          while (!s.swarmGifts && elapsed < 15000) {
            tickSwarm(s);
            elapsed++;
          }
          expect(Math.abs(elapsed - forecast.ticks!)).toBeLessThanOrEqual(1);
          expect(s.swarmGifts).toBe(forecast.amount);
        }
      }
    }
  });

  it('explains paused generation in the simulation’s priority order without losing credit', () => {
    const s = swarm({
      giftBits: 62500, giftCountdown: 1500, sliderPos: 0, giftBitGenerationRate: 12,
      disorgFlag: 1, boredomFlag: 1, spaceFlag: 1, powMod: 0,
      harvesterLevel: 0, wireDroneLevel: 0,
    });
    for (const [change, status] of [
      [{}, 5], [{ disorgFlag: 0 }, 3], [{ boredomFlag: 0 }, 7],
      [{ harvesterLevel: 1 }, 8], [{ wireDroneLevel: 1 }, 9],
      [{ projectFlags: { 130: 1 } }, 6], [{ powMod: 1 }, 0],
    ] as const) {
      Object.assign(s, change);
      expect(swarmForecast(s)).toMatchObject({ status, ticks: null, percent: 50 });
      tickSwarm(s);
      expect(s.swarmStatus).toBe(status);
      expect(s.giftBits).toBe(62500);
    }
    setSlider(s, 100);
    expect(swarmForecast(s).ticks).toBeGreaterThan(0);
    tickSwarm(s);
    expect(s.giftBits).toBeGreaterThan(62500);
  });

  it('releases a finished gift once with zero Think and repairs invalid periods on import', () => {
    const s = hydrateGameState(swarm({ sliderPos: 0, giftBits: 125001, giftCountdown: -0.5, giftPeriod: 0 }));
    expect(swarmForecast(s)).toMatchObject({ ticks: 1, amount: 1, percent: 100 });
    tickSwarm(s);
    tickSwarm(s);
    expect(s.swarmGifts).toBe(1);
    expect(swarmForecast(s)).toMatchObject({ ticks: null, percent: 0 });
    expect(s.giftCountdown).toBe(125000);
  });

  it('charges each actual recovery once, even before the status field refreshes', () => {
    const s = swarm({ boredomFlag: 1, disorgFlag: 1, creativity: 50000, yomi: 4999 });
    entertainSwarm(s);
    synchSwarm(s);
    expect(s).toMatchObject({ boredomFlag: 1, disorgFlag: 1, creativity: 50000, yomi: 4999 });
    s.yomi = 25000;
    synchSwarm(s);
    synchSwarm(s);
    expect(s).toMatchObject({ disorgFlag: 0, yomi: 20000 });
    entertainSwarm(s);
    entertainSwarm(s);
    expect(s).toMatchObject({ boredomFlag: 0, creativity: 40000, entertainCost: 20000 });
  });

  it('keeps imported or invalid focus values from reversing the matter pipeline', () => {
    const s = hydrateGameState(swarm({ sliderPos: 205, acquiredMatter: 20000, wire: 30 }));
    expect(s.sliderPos).toBe(200);
    acquireMatter(s);
    processMatter(s);
    expect(s).toMatchObject({ acquiredMatter: 20000, wire: 30, mps: 0, wpps: 0 });
    expect(hydrateGameState(swarm({ sliderPos: -1 })).sliderPos).toBe(0);
    expect(hydrateGameState(swarm({ sliderPos: 57.5 })).sliderPos).toBe(57.5);
    setSlider(s, 75);
    setSlider(s, NaN);
    setSlider(s, Infinity);
    expect(s.sliderPos).toBe(75);
  });
});
