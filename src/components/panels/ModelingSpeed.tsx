import { TICK_MS } from '../../game/engine';
import { modelingProject } from '../../game/projectCatalog/modeling';
import { modelingSpeed } from '../../game/tournament';
import { tr } from '../../i18n';
import { numberValue } from '../../i18n/message';
import type { DisplaySnapshot } from '../../store/useGameStore';

export function ModelingSpeed({ snap: s }: { snap: DisplaySnapshot }) {
  const speed = modelingSpeed(s);
  if (speed === 1 && modelingProject(s) === null) return null;
  const work = s.currentTournament?.ticksRemaining ?? 0;
  const seconds = Math.ceil(Math.ceil(work / speed) * TICK_MS / 1000);
  return (
    <div className="stat-row modeling-speed">
      <span className="stat-label">{tr('modeling.open')}</span>
      <span className="stat-value">
        {tr('modeling.rate', { speed })}
        {seconds > 0 && <> · {tr('modeling.left', { seconds: numberValue(seconds) })}</>}
      </span>
    </div>
  );
}
