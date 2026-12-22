import { useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { PanelVisibility } from '../components/ui/PanelVisibility';
import { useReducedMotion } from './useReducedMotion';

export type TournamentCell = 'AA' | 'AB' | 'BA' | 'BB';
const CELLS: TournamentCell[] = ['AA', 'AB', 'BA', 'BB'];

const pageVisible = () => !document.hidden;

function subscribeVisibility(notify: () => void) {
  document.addEventListener('visibilitychange', notify);
  return () => document.removeEventListener('visibilitychange', notify);
}

/** Decorative only: unmounting this hook never changes rewards or game timing. */
export function useTournamentAnimation(running: boolean, payoff: number[][]) {
  const [flash, setFlash] = useState<TournamentCell | null>(null);
  const visible = useContext(PanelVisibility);
  const inForeground = useSyncExternalStore(subscribeVisibility, pageVisible);
  const reducedMotion = useReducedMotion();
  const animateGrid = running && visible && inForeground && !reducedMotion;
  useEffect(() => {
    if (!animateGrid) return;
    const weights = payoff.flat();
    const total = weights.reduce((sum, weight) => sum + weight, 0) || 4;
    let on = false;
    const animate = () => {
      on = !on;
      if (!on) { setFlash(null); return; }
      // Preserve the existing payoff-weighted flashes without consuming the
      // saved random stream or affecting tournament results.
      let roll = Math.random() * total;
      const index = weights.findIndex(weight => { roll -= weight; return roll <= 0; });
      setFlash(CELLS[index < 0 ? 3 : index]);
    };
    animate();
    const timer = window.setInterval(animate, 200);
    return () => window.clearInterval(timer);
  }, [animateGrid, payoff]);
  return animateGrid ? flash : null;
}
