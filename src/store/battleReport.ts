import type { GameState } from '../game/state';
import { battleEndTimer, countAlive, visibleBattle } from '../game/systems/combat';

function displayedCombatants(alive: number, remaining: number, initial: number, scale: number): number {
  if (!alive) return 0;
  const visible = alive * Math.max(1, scale);
  return Math.max(remaining, Math.min(initial > 0 ? initial : visible, visible));
}

// Only the canvas needs positions and velocities. The React panel displays
// a single report, including while the result is on screen.
export function battleReport(state: GameState) {
  const battle = visibleBattle(state);
  if (!battle) return null;
  const scale = battle.scale || state.battleScale || Math.max(1, Math.min(state.probeCount, state.drifterCount) / 100);
  const initialProbes = battle.initialClipProbes ?? battle.clipProbes ?? 0;
  const initialDrifters = battle.initialDrifterProbes ?? battle.drifterProbes ?? 0;
  const result = battle.result && battle.endDelay < battleEndTimer(state) ? battle.result : null;
  // Losses per marker are capped independently of the starting forces.
  // Only live markers fight, even if fleet units or fading bursts remain.
  const probes = battle.result === 'defeat' ? 0 : countAlive(battle.probeShips);
  const drifters = battle.result === 'victory' ? 0 : countAlive(battle.drifterShips);
  return {
    name: battle.name || state.battleName,
    scale,
    initialProbes,
    initialDrifters,
    probeStrength: probes / Math.max(1, battle.probeShips.length),
    drifterStrength: drifters / Math.max(1, battle.drifterShips.length),
    probes: displayedCombatants(probes, battle.clipProbes, initialProbes, scale),
    drifters: displayedCombatants(drifters, battle.drifterProbes, initialDrifters, scale),
    result,
    honor: result && battle.honorApplied ? battle.honor : null,
  };
}
