import { tr } from './i18n';
import { useLocale } from './i18n/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useGameRuntime } from './hooks/useGameRuntime';
import { useGameStore } from './store/useGameStore';
import { GameHeader } from './components/GameHeader';
import { GameLayout } from './components/GameLayout';
import { AutonomousOverlay } from './components/AutonomousOverlay';
import { DevMenu } from './components/DevMenu';
import { AdminMenu } from './components/AdminMenu';

export default function App() {
  useLocale();
  const { revision: gameRevision, reconciling } = useGameRuntime();
  const snap = useGameStore(st => st.snap);
  const [showHypnoTransition, setShowHypnoTransition] = useState(false);
  const previous = useRef({ revision: gameRevision, humanFlag: snap?.humanFlag });

  // A replacement also removes the control that opened the old dialog.
  // Restore a keyboard starting point without focusing anything on startup.
  useLayoutEffect(() => {
    if (previous.current.revision && previous.current.revision !== gameRevision &&
        document.activeElement === document.body) {
      document.querySelector<HTMLElement>('[data-header-actions]')?.focus({ preventScroll: true });
    }
  }, [gameRevision]);

  useEffect(() => {
    const old = previous.current;
    previous.current = { revision: gameRevision, humanFlag: snap?.humanFlag };
    if (old.revision !== gameRevision) {
      setShowHypnoTransition(false);
      return;
    }
    if (old.humanFlag === 1 && snap?.humanFlag === 0) {
      setShowHypnoTransition(true);
      const timer = window.setTimeout(() => setShowHypnoTransition(false), 3500);
      return () => window.clearTimeout(timer);
    }
  }, [snap?.humanFlag, gameRevision]);

  if (!snap) return <div style={{ padding: 24, color: 'var(--text-dim)' }}>{tr("app.loading")}</div>;

  return (
    <>
      <div {...(reconciling ? { inert: '' } : {})}>
        {import.meta.env.DEV && <DevMenu />}
        {import.meta.env.DEV && <AdminMenu />}
        <GameHeader key={`header-${gameRevision}`} snap={snap} />
        <GameLayout key={`layout-${gameRevision}`} snap={snap} reconciling={reconciling} />
      </div>
      {reconciling && <AutonomousOverlay />}

      {showHypnoTransition && (
        <div className="phase-transition" role="status">
          <div>
            <strong>{tr('app.hypnodronesReleased')}</strong>
            {tr('app.allResourcesNowAvailableForClipProduction')}
          </div>
        </div>
      )}
    </>
  );
}
