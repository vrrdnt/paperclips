import { describe, expect, it } from 'vitest';
import { makeInitialState, type Ship } from '../src/game/state';
import { tickBattles, visibleBattle } from '../src/game/systems/combat';
import { hydrateGameState } from '../src/game/hydrate';
import { createSnapshot } from '../src/store/snapshot';
import { serializeSave } from '../src/game/saveCodec';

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
  it('restores legacy fleet counts and scale before the first frame or another save', () => {
    const ship = { x: 5, y: 5, vx: 0, vy: 0, alive: true, side: 'probe' };
    const roster = {
      id: 3,
      probeShips: [ship, { ...ship, alive: false, framesDead: 10 }],
      drifterShips: [{ ...ship, x: 300, side: 'drifter' }],
    };
    const input = { ...makeInitialState(7), battleScale: 25, battles: [roster] };
    const state = hydrateGameState(input);
    const report = createSnapshot(state).battleReport;
    expect(report).toMatchObject({
      name: 'Drifter Attack 3', scale: 25, probes: 25, initialProbes: 50, drifters: 25, initialDrifters: 25,
    });
    expect(state.battles[0]).toMatchObject({
      unitSize: 25, leftShips: 2, rightShips: 1, endDelay: 0, honorApplied: false, over: false, result: null,
    });
    expect(roster).not.toHaveProperty('clipProbes');
    const restored = hydrateGameState(JSON.parse(serializeSave(state, 123)).state);
    expect(restored.battles).toEqual(state.battles);
    tickBattles(restored);
    tickBattles(restored);
    expect(createSnapshot(restored).battleReport).toEqual(report);
    expect(() => hydrateGameState({ ...input, battleScale: Number.MAX_VALUE })).toThrow(/battle/i);
  });

  it('preserves explicit zero counts and uses local scale ahead of an older global report', () => {
    const state = edgeBattle();
    const roster = { ...state.battles[0], scale: 3, unitSize: undefined, clipProbes: 0, initialClipProbes: 0,
      initialDrifterProbes: undefined, drifterProbes: undefined };
    const restored = hydrateGameState({ ...state, battleScale: 25, battles: [roster] });
    expect(restored.battles[0]).toMatchObject({
      scale: 3, unitSize: 3, clipProbes: 0, initialClipProbes: 0, drifterProbes: 24, initialDrifterProbes: 24,
    });
    const spent = hydrateGameState({ ...state, battles: [{ ...roster, unitSize: 0 }] });
    expect(spent.battles[0]).toMatchObject({ unitSize: 0, drifterProbes: 0 });
  });

  it('publishes battle counts and outcomes without copying moving ships into React', () => {
    const state = edgeBattle();
    const battle = state.battles[0];
    const first = createSnapshot(state);
    expect(first).not.toHaveProperty('battles');
    expect(first.battleReport).toStrictEqual({
      name: 'Test', scale: 1, initialProbes: 8, initialDrifters: 8,
      probes: 8, drifters: 8, result: null, honor: null,
    });
    const ship = battle.probeShips[0];
    ship.x += 12;
    expect(createSnapshot(state, first)).toBe(first);
    const saved = JSON.parse(serializeSave(state, 17)).state;
    expect(saved.battles[0].probeShips[0].x).toBe(ship.x);
    expect(saved).not.toHaveProperty('battleReport');
    ship.alive = false;
    ship.framesDead = 9;
    battle.clipProbes = 7;
    expect(createSnapshot(state, first)).toBe(first);
    ship.framesDead++;
    const fewer = createSnapshot(state, first);
    expect(fewer.battleReport?.probes).toBe(7);
    expect(first.battleReport?.probes).toBe(8);
    state.ticks++;
    expect(createSnapshot(state, fewer).battleReport).toBe(fewer.battleReport);
    Object.assign(battle, { over: true, result: 'victory', endDelay: 100, honor: 17, honorApplied: true });
    expect(createSnapshot(state, fewer).battleReport).toBe(fewer.battleReport);
    battle.endDelay++;
    state.projectFlags[121] = 1;
    const outcome = createSnapshot(state, fewer);
    expect(outcome.battleReport).toMatchObject({ result: 'victory', honor: 17 });
    state.battles = [];
    expect(createSnapshot(state, outcome).battleReport).toBeNull();
  });

  it('selects the same most recent live battle for the display, migration and simulation', () => {
    const state = edgeBattle();
    const battle = state.battles[0];
    state.battles = [battle, { ...battle, id: 2 }, { ...battle, id: 3, over: true }];
    expect(visibleBattle(state)?.id).toBe(2);
    expect(state.battles).toHaveLength(3);
    expect(hydrateGameState(state).battles.map(b => b.id)).toEqual([2]);
    state.battles[1].over = true;
    state.battles[0].over = true;
    expect(visibleBattle(state)?.id).toBe(3);
    tickBattles(state);
    expect(state.battles.map(b => b.id)).toEqual([3]);
  });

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
