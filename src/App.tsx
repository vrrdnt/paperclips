import { tr } from './i18n';
import { useLocale } from './i18n/react';
import { useEffect, useRef, useState } from 'react';
import { useGameRuntime } from './hooks/useGameRuntime';
import { useGameStore } from './store/useGameStore';
import { GameHeader } from './components/GameHeader';
import { GameLayout } from './components/GameLayout';
import { DevMenu } from './components/DevMenu';
import { AdminMenu } from './components/AdminMenu';

export default function App() {
  useLocale();
  const { revision: gameRevision, offlineProgress } = useGameRuntime();
  const snap = useGameStore(st => st.snap);
  const [showHypnoTransition, setShowHypnoTransition] = useState(false);
  const previous = useRef({ revision: gameRevision, humanFlag: snap?.humanFlag });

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
      <div {...(offlineProgress !== null ? { inert: '' } : {})}>
        {import.meta.env.DEV && <DevMenu />}
        {import.meta.env.DEV && <AdminMenu />}
        <GameHeader key={`header-${gameRevision}`} snap={snap} />
        <GameLayout key={`layout-${gameRevision}`} snap={snap} />
      </div>
      {offlineProgress !== null && (
        <div className="autonomous-overlay">
          <div className="autonomous-status" role="status" aria-live="polite">
            <strong>{tr("app.restoringCentralCoordination")}</strong>
            <p>{tr("app.reconcilingAutonomousActivity")}</p>
            <progress aria-label={tr("app.reconcilingAutonomousActivity2")} value={offlineProgress} max={1} />
          </div>
        </div>
      )}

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
