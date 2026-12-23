import { tr } from '../i18n';
import { useLocale } from '../i18n/react';
import { useGameStore } from '../store/useGameStore';
import { useModalSurface } from '../hooks/useModalSurface';

// A save or history dialog can already be open on return. An ordinary
// inert ancestor cannot block an open modal. Keep its draft and Back entry
// intact underneath this temporary surface.
export function AutonomousOverlay() {
  useLocale();
  const progress = useGameStore(state => state.offlineProgress);
  const ref = useModalSurface('progress');

  return <dialog ref={ref} className="autonomous-overlay" aria-labelledby="restoring-title"
    onCancel={event => event.preventDefault()}>
    <div className="autonomous-status" role="status" aria-live="polite">
      <strong id="restoring-title">{tr('app.restoringCentralCoordination')}</strong>
      <p>{tr('app.reconcilingAutonomousActivity')}</p>
      <progress aria-label={tr('app.reconcilingAutonomousActivity2')} value={progress ?? 1} max={1} />
    </div>
  </dialog>;
}
