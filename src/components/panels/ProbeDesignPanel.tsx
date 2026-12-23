import { Satellite } from 'lucide-react';
import { localizedNumber, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { SectionCard } from '../ui/SectionCard';
import { ActionGroup } from '../ui/ActionGroup';
import { Btn } from '../ui/Btn';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { game } from '../../game/runtime';
import { increaseProbeTrust, increaseMaxTrust } from '../../game/actions';
import { probeTrustCost, probeUsed } from '../../game/probes';
import { ProbeInspector } from '../fleet/ProbeInspector';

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
        <ProbeInspector snap={s} available={available} />
      </>}
    </SectionCard>
  );
}
