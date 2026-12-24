import { localizedCompact as spellf, localizedNumber, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { useGraphics } from '../../browser/display';
import { Shield } from 'lucide-react';
import { memo } from 'react';
import { SectionCard } from '../ui/SectionCard';
import { CombatCanvas } from './CombatCanvas';
import { ListeningPost } from '../ui/ListeningPost';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { DisplaySnapshot } from '../../store/useGameStore';

interface Props {
  report: DisplaySnapshot['battleReport'];
  hasDrifters: boolean;
  showDisplay: boolean;
}

function StrengthMeter({ label, strength }: { label: string; strength: number }) {
  const percent = Math.round(strength * 1000) / 10;
  return (
    <span role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <i style={{ width: percent + '%', minWidth: strength > 0 ? 1 : 0 }} />
    </span>
  );
}

function ratioNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (n >= 1000) return spellf(n);
  if (n >= 100) return localizedNumber(Math.round(n));
  return localizedNumber(n, n >= 10 ? 1 : 2);
}

function battleRatio(clips: number, drifters: number): string {
  if (clips <= 0 && drifters <= 0) return '0:0';
  if (clips <= 0) return '0:1';
  if (drifters <= 0) return '1:0';
  if (clips >= drifters) return `${ratioNumber(clips / drifters)}:1`;
  return `1:${ratioNumber(drifters / clips)}`;
}

export const CombatPanel = memo(function CombatPanel({ report: active, hasDrifters, showDisplay }: Props) {
  useLocale();
  const graphics = useGraphics();
  const reduced = useReducedMotion();
  const battleName = active?.name || tr('combat.drifterAttack');
  const idle = hasDrifters ? tr('combatPanel.awaitingDrifterAttack') : tr('combatPanel.noActiveBattle');

  return (
    <SectionCard titleKey="combatPanel.combat" icon={<Shield size={14} />}>
      <div className="battle-heading" role="status" aria-atomic="true">
        <span>{active ? battleName : idle}</span>
        {active?.result && (
          <span className={`battle-outcome ${active.result}`}>
            {active.result === 'victory' ? tr('combatPanel.victory2') : tr('combatPanel.defeat2')}
            {active.honor !== null && <> · {tr('combatPanel.honor', {
              honorSign: active.honor >= 0 ? '+' : '-', value2: spellf(Math.abs(active.honor)),
            })}</>}
          </span>
        )}
      </div>
      {graphics && showDisplay && (active && !reduced ? <CombatCanvas /> : <ListeningPost />)}
      {active && (
        <>
          {graphics && <div className="battle-strength" role="group" aria-label={tr('combatPanel.strength')} title={tr('combatPanel.strength')}>
            <StrengthMeter label={tr('combatPanel.probes')} strength={active.probeStrength} />
            <StrengthMeter label={tr('combatPanel.drifters')} strength={active.drifterStrength} />
          </div>}
          <dl className="battle-report-grid">
            <dt className="stat-label"><span className="ship-key probe" aria-hidden="true" />{tr('combatPanel.probes')}</dt>
            <dd className="stat-value">{spellf(active.probes)}</dd>
            <dt className="stat-label"><span className="ship-key drifter" aria-hidden="true" />{tr('combatPanel.drifters')}</dt>
            <dd className="stat-value">{spellf(active.drifters)}</dd>
            <dt className="stat-label">{tr('combatPanel.ratio')}</dt>
            <dd className="stat-value">{battleRatio(active.initialProbes, active.initialDrifters)}</dd>
            <dt className="stat-label">{tr('combatPanel.loss')}</dt>
            <dd className="stat-value">{tr('combatPanel.upTo', { battleScale: spellf(active.scale) })}</dd>
          </dl>
        </>
      )}
    </SectionCard>
  );
});
