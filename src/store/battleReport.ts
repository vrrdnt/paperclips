import type { GameState, Ship } from '../game/state';
import { battleEndTimer, visibleBattle } from '../game/systems/combat';

function displayedCombatants(ships: readonly Ship[], remaining: number, initial: number, scale: number): number {
  const safeRemaining = Math.max(0, remaining);
  // The canvas keeps the burst from a lost ship visible for ten frames.
  let count = 0;
  for (const ship of ships) if (ship.alive || ship.framesDead < 10) count++;
  if (count === 0) return safeRemaining;

  const visible = count * Math.max(1, scale);
  return Math.max(safeRemaining, Math.min(initial > 0 ? initial : visible, visible));
}

// Only the canvas needs positions and velocities. The React panel displays
// a single report, including during the delay before a result is announced.
export function battleReport(state: GameState) {
  const battle = visibleBattle(state);
  if (!battle) return null;
  const scale = battle.scale || state.battleScale || Math.max(1, Math.min(state.probeCount, state.drifterCount) / 100);
  const initialProbes = battle.initialClipProbes ?? battle.clipProbes ?? 0;
  const initialDrifters = battle.initialDrifterProbes ?? battle.drifterProbes ?? 0;
  const result = battle.result && battle.endDelay < battleEndTimer(state) ? battle.result : null;
  return {
    name: battle.name || state.battleName,
    scale,
    initialProbes,
    initialDrifters,
    probes: displayedCombatants(battle.probeShips, battle.clipProbes, initialProbes, scale),
    drifters: displayedCombatants(battle.drifterShips, battle.drifterProbes, initialDrifters, scale),
    result,
    honor: result && battle.honorApplied ? battle.honor : null,
  };
}
