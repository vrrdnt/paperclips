import { memo, useContext, useEffect, useRef } from 'react';
import { ReceiverGlass } from '../ui/ListeningPost';
import { PanelVisibility } from '../ui/PanelVisibility';
import { getTheme, subscribeTheme } from '../../browser/theme';
import type { Battle } from '../../game/state';
import { game } from '../../game/runtime';
import { BATTLE_W as W, BATTLE_H as H, visibleBattle } from '../../game/systems/combat';
import { createPlot, SCALE } from './combatPlot';

export const CombatCanvas = memo(function CombatCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const visible = useContext(PanelVisibility);

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let raf = 0;
    let inViewport = true;
    let disposed = false;
    let lastTick = -1;
    let lastBattle: Battle | undefined;
    let theme = getTheme();
    let draw = createPlot(ctx);

    function paint(force = false) {
      const battle = visibleBattle(game.state);
      if (!force && battle === lastBattle && (!battle || game.state.ticks === lastTick)) return;
      lastTick = game.state.ticks;
      lastBattle = battle;

      draw(battle);
    }

    function frame() {
      paint();
      raf = requestAnimationFrame(frame);
    }

    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      if (getTheme() !== theme) {
        theme = getTheme();
        draw = createPlot(ctx);
      }
      paint(true);
    };
    function syncVisibility() {
      cancelAnimationFrame(raf);
      if (!inViewport || document.visibilityState !== 'visible') return;
      refresh();
      raf = requestAnimationFrame(frame);
    }
    // Fleet can stay active with combat below the fold. Keep the initial
    // draw and palette refreshes, but pause continuous drawing while away.
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      const next = entries[entries.length - 1].isIntersecting;
      if (disposed || next === inViewport) return;
      inViewport = next;
      syncVisibility();
    });
    observer?.observe(canvas);
    syncVisibility();
    const unsubscribe = subscribeTheme(refresh);
    document.addEventListener('visibilitychange', syncVisibility);
    return () => {
      disposed = true;
      observer?.disconnect();
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', syncVisibility);
      unsubscribe();
    };
  }, [visible]);

  return <div className="combat-display" aria-hidden="true">
    <canvas ref={canvasRef} width={W * SCALE} height={H * SCALE} className="combat-canvas" aria-hidden="true" />
    <ReceiverGlass />
  </div>;
});
