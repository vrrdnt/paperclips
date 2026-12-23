import { memo, useId } from 'react';
import { Satellite } from 'lucide-react';
import { localizedNumber, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { SectionCard } from '../ui/SectionCard';
import { ActionGroup } from '../ui/ActionGroup';
import { Btn } from '../ui/Btn';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { game } from '../../game/runtime';
import { raiseProbeAttr, lowerProbeAttr, increaseProbeTrust, increaseMaxTrust } from '../../game/actions';
import { PROBE_ATTRIBUTES, probeLevel, probeTrustCost, probeUsed, type ProbeAttr } from '../../game/probes';

interface LevelProps {
  attribute: ProbeAttr;
  assigned: number;
  effective: number;
  trust: number;
  available: number;
}

// Fleet totals change every frame. Only update the controls when a level,
// the available budget, the equipped artifacts or the language changes.
const ProbeLevel = memo(function ProbeLevel({ attribute, assigned, effective, trust, available }: LevelProps) {
  useLocale();
  const id = useId();
  const label = tr(`probe.attributes.${attribute}`);
  const bonus = effective - assigned;
  const description = bonus
    ? tr('probeDesignPanel.boosted', { assigned, bonus, effective, available })
    : tr('probeDesignPanel.assigned', { assigned, available });
  return (
    <ActionGroup className="probe-row" aria-label={label} aria-describedby={id}>
      <div className="probe-label">
        {label}
        <div className="progress-bar" aria-hidden="true">
          <div className="progress-fill" style={{ width: trust > 0 ? `${Math.min(100, assigned / trust * 100)}%` : '0%' }} />
        </div>
      </div>
      <span className="probe-val" title={description}>
        {localizedNumber(assigned)}
        {bonus > 0 && <span className="probe-bonus"> +{localizedNumber(bonus)}</span>}
      </span>
      <span id={id} hidden>{description}</span>
      <Btn holdRepeat onClick={() => game.act(lowerProbeAttr, attribute)}
        aria-label={tr('probeDesignPanel.decrease', { label })} aria-describedby={id} disabled={assigned < 1}>−</Btn>
      <Btn holdRepeat onClick={() => game.act(raiseProbeAttr, attribute)}
        aria-label={tr('probeDesignPanel.increase', { label })} aria-describedby={id} disabled={available < 1}>+</Btn>
    </ActionGroup>
  );
});

export function ProbeDesignPanel({ snap: s }: { snap: DisplaySnapshot }) {
  useLocale();
  if (!s.spaceFlag) return null;
  const design = s.dismantle < 1;
  const canBuyTrust = design || s.endTimer1 < 50;
  const honorUnlocked = s.projectFlags[121] === 1;
  const canRaiseLimit = honorUnlocked && (design || s.endTimer1 < 100);
  if (!canBuyTrust && !canRaiseLimit) return null;

  const available = Math.max(0, s.probeTrust - probeUsed(s));
  const cost = probeTrustCost(s.probeTrust);
  const attributes = PROBE_ATTRIBUTES.filter(key => key !== 'probeCombat' || s.projectFlags[131] === 1);
  const hasBonuses = attributes.some(key => probeLevel(s, key) > s[key]);

  return (
    <SectionCard titleKey="probeDesignPanel.vonNeumannProbeDesign" icon={<Satellite size={14} />}>
      <div className="stat-row">
        <span className="stat-label">{tr('probeDesignPanel.probeTrust')}</span>
        <span className="stat-value">{tr('probeDesignPanel.text', { probeTrust: s.probeTrust, maxTrust: s.maxTrust })}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">{tr('probeDesignPanel.available')}</span>
        <span className="stat-value">{localizedNumber(available)}</span>
      </div>
      {honorUnlocked && (
        <div className="stat-row">
          <span className="stat-label">{tr('probeDesignPanel.honor')}</span>
          <span className="stat-value">{localizedNumber(s.honor, Number.isInteger(s.honor) ? 0 : 2)}</span>
        </div>
      )}
      <ActionGroup className="row" style={{ marginTop: 6 }} aria-label={tr('probeDesignPanel.probeTrust')}
        aria-description={tr('probeDesignPanel.text', { probeTrust: s.probeTrust, maxTrust: s.maxTrust })}>
        {canBuyTrust && (
          <Btn holdRepeat onClick={() => game.act(increaseProbeTrust)}
            disabled={s.yomi < cost || s.probeTrust >= s.maxTrust}>
            {tr('probeDesignPanel.trustYomi', { probeTrustCost: localizedNumber(cost) })}
          </Btn>
        )}
        {canRaiseLimit && (
          <Btn holdRepeat onClick={() => game.act(increaseMaxTrust)} disabled={s.honor < s.maxTrustCost}>
            {tr('probeDesignPanel.maxHonor', { value1: localizedNumber(s.maxTrustCost, 2) })}
          </Btn>
        )}
      </ActionGroup>
      {design && <>
        <hr className="divider" />
        {hasBonuses && <div className="probe-bonus stat-label">{tr('probeDesignPanel.freeBonus')}</div>}
        <div className="probe-grid">
          {attributes.map(key => (
            <ProbeLevel key={key} attribute={key} assigned={s[key]} effective={probeLevel(s, key)}
              trust={s.probeTrust} available={available} />
          ))}
        </div>
      </>}
    </SectionCard>
  );
}
