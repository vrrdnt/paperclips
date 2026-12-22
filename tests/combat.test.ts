import { describe, expect, it } from 'vitest';
import { makeInitialState, type Ship } from '../src/game/state';
import { tickBattles } from '../src/game/systems/combat';

function edgeBattle() {
  // Start in the four corner cells in non-spatial order, plus a crowd in
  // the middle. A grid wrap or changed traversal order changes the rolls.
  const positions = [[309, 1], [1, 2], [1, 149], [309, 149], [77, 89], [77, 89], [77, 89], [77, 89]];
  function team(side: Ship['side'], vx: number): Ship[] {
    return positions.map(([x, y]) => ({ x, y, vx, vy: 0.1, gx: 0, gy: 0, framesDead: 0, alive: true, side }));
  }
  const state = makeInitialState(1234);
  Object.assign(state, { probeCombat: 4, probeCount: 8, drifterCount: 8, battleFrameAccumulator: 6 });
  state.battles = [{
    id: 1, name: 'Test', scale: 1, unitSize: 1, initialClipProbes: 8, initialDrifterProbes: 8,
    clipProbes: 8, drifterProbes: 8, territory: 0, leftShips: 8, rightShips: 8,
    probeShips: team('probe', 0.5), drifterShips: team('drifter', -0.6),
    timer: 0, battleClock: 0, masterClock: 0, endDelay: 0, over: false,
    result: null, honor: 0, honorApplied: false,
  }];
  return state;
}

describe('combat grid', () => {
  it('keeps row-major rolls and alternating in-place movement at edges and in crowds', () => {
    const state = edgeBattle();
    tickBattles(state);
    const { probeShips, drifterShips } = state.battles[0];
    expect(probeShips.map(p => p.alive)).toEqual([false, false, true, true, true, false, true, true]);
    expect(drifterShips.every(p => p.alive)).toBe(true);
    expect(state.randomState).toBe(3535250466);
    expect(probeShips[0]).toMatchObject({ gx: 30, gy: 0, x: 309.037954992 });
    expect(drifterShips[3]).toMatchObject({ gx: 30, gy: 14, x: 308.306948 });
    expect(probeShips[7]).toMatchObject({ x: 77.18903276687941, y: 89.45145937723278 });
  });

  it('reuses cells without retaining combatants or changing the post-battle delay', () => {
    const state = edgeBattle();
    for (let i = 0; i < 120; i++) {
      // A new battle object forces the derived grid to be rebuilt.
      const uncached = structuredClone(state);
      tickBattles(state);
      tickBattles(uncached);
      expect(state).toEqual(uncached);
    }
    const battle = state.battles[0];
    expect(battle.result).toBe('defeat');
    expect(battle.endDelay).toBe(72);
    expect(battle.probeShips.every(p => !p.alive && p.framesDead === 10)).toBe(true);
    expect(state.probeCount).toBe(0);
    expect(state.drifterCount).toBe(8);
    expect(state.randomState).toBe(3975262545);
  });
});
