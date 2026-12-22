import { useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { PanelVisibility } from '../components/ui/PanelVisibility';
import { game } from '../game/runtime';

export type TournamentCell = 'AA' | 'AB' | 'BA' | 'BB';
const CELLS: TournamentCell[] = ['AA', 'AB', 'BA', 'BB'];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const allowFlashes = () => !document.hidden && !reducedMotion.matches;

function subscribeMotion(notify: () => void) {
  reducedMotion.addEventListener('change', notify);
  document.addEventListener('visibilitychange', notify);
  return () => {
    reducedMotion.removeEventListener('change', notify);
    document.removeEventListener('visibilitychange', notify);
  };
}

/** Decorative only: unmounting this hook never changes rewards or game timing. */
export function useTournamentAnimation(running: boolean) {
  const [flash, setFlash] = useState<TournamentCell | null>(null);
  const visible = useContext(PanelVisibility);
  const allowMotion = useSyncExternalStore(subscribeMotion, allowFlashes);
  const animateGrid = running && visible && allowMotion;
  useEffect(() => {
    if (!animateGrid) return;
    let on = false;
    const animate = () => {
      on = !on;
      const tournament = game.state.currentTournament;
      if (!on || !tournament) { setFlash(null); return; }
      const weights = tournament.payoff.flat();
      // Preserve the existing payoff-weighted flashes without consuming the
      // saved random stream or affecting tournament results.
      let roll = Math.random() * (weights.reduce((sum, weight) => sum + weight, 0) || 4);
      const index = weights.findIndex(weight => { roll -= weight; return roll <= 0; });
      setFlash(CELLS[index < 0 ? 3 : index]);
    };
    animate();
    const timer = window.setInterval(animate, 200);
    return () => window.clearInterval(timer);
  }, [animateGrid]);
  const tournament = game.state.currentTournament;
  if (!running || !tournament) return { flash: null, round: 0, matchup: null };
  const elapsed = Math.max(0, tournament.totalRounds * 100 - tournament.ticksRemaining);
  const round = Math.min(tournament.totalRounds - 1, Math.floor(elapsed / 100));
  const strategies = tournament.strategies;
  const count = strategies.length;
  const h = Math.floor(round / count);
  const v = round < count ? round : (round - count + 1) % count;
  return {
    flash: animateGrid ? flash : null,
    round: round + 1,
    matchup: [strategies[h], strategies[v]] as [string, string],
  };
}
