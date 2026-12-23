import { memo, useId, useState } from 'react';
import { useGraphics } from '../../browser/display';
import { X } from 'lucide-react';
import { localizedNumber, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { ActionGroup } from '../ui/ActionGroup';
import { Btn } from '../ui/Btn';
import { Dialog } from '../ui/Dialog';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { game } from '../../game/runtime';
import { raiseProbeAttr, lowerProbeAttr } from '../../game/actions';
import { PROBE_ATTRIBUTES, probeLevel, type ProbeAttr } from '../../game/probes';
import { ProbeDiagram, tappedPart } from './ProbeDiagram';

interface LevelProps {
  attribute: ProbeAttr;
  assigned: number;
  effective: number;
  trust: number;
  available: number;
  select?: (key: ProbeAttr) => void;
}

// Fleet totals change every frame. Only update the controls when a level,
// the available budget, the equipped artifacts or the language changes.
const ProbeLevel = memo(function ProbeLevel({ attribute, assigned, effective, trust, available, select }: LevelProps) {
  useLocale();
  const id = useId();
  const label = tr(`probe.attributes.${attribute}`);
  const mark = () => select?.(attribute);
  const bonus = effective - assigned;
  const description = bonus
    ? tr('probeDesignPanel.boosted', { assigned, bonus, effective, available })
    : tr('probeDesignPanel.assigned', { assigned, available });
  return (
    <ActionGroup className="probe-row" aria-label={label} aria-describedby={id}>
      <div className="probe-label">
        {select ? label : tr('probeDesignPanel.points')}
        <div className="progress-bar" aria-hidden="true">
          <div className="progress-fill" style={{ width: trust > 0 ? `${Math.min(100, assigned / trust * 100)}%` : '0%' }} />
        </div>
      </div>
      <span className="probe-val" title={description}>
        {localizedNumber(assigned)}
        {bonus > 0 && <span className="probe-bonus"> +{localizedNumber(bonus)}</span>}
      </span>
      <span id={id} hidden>{description}</span>
      <Btn holdRepeat onFocus={mark} onClick={() => { mark(); game.act(lowerProbeAttr, attribute); }}
        aria-label={tr('probeDesignPanel.decrease', { label })} aria-describedby={id} disabled={assigned < 1}>−</Btn>
      <Btn holdRepeat onFocus={mark} onClick={() => { mark(); game.act(raiseProbeAttr, attribute); }}
        aria-label={tr('probeDesignPanel.increase', { label })} aria-describedby={id} disabled={available < 1}>+</Btn>
    </ActionGroup>
  );
});

interface InspectorProps { snap: DisplaySnapshot; available: number }

export const ProbeInspector = memo(function ProbeInspector({ snap: s, available }: InspectorProps) {
  useLocale();
  const graphics = useGraphics();
  const [open, setOpen] = useState(false);
  const [marked, select] = useState<ProbeAttr | null>(null);
  const attributes = PROBE_ATTRIBUTES.filter(key => key !== 'probeCombat' || s.projectFlags[131] === 1);
  const selected = marked && attributes.includes(marked) ? marked : null;
  const current = selected ?? 'probeSpeed';
  const title = tr('probeDesignPanel.vonNeumannProbeDesign');
  const hasBonuses = attributes.some(key => probeLevel(s, key) > s[key]);
  const close = () => setOpen(false);
  function control(key: ProbeAttr, compact: boolean) {
    return <ProbeLevel key={key} attribute={key} assigned={s[key]} effective={probeLevel(s, key)}
      trust={s.probeTrust} available={available} select={compact ? select : undefined} />;
  }

  return <>
    <button type="button" className="probe-inspect" aria-label={tr('probeDesignPanel.inspect')} aria-haspopup="dialog"
      onClick={event => {
        event.currentTarget.focus({ preventScroll: true });
        select(tappedPart(event.target) ?? current);
        setOpen(true);
      }}>
      {graphics ? <ProbeDiagram snap={s} selected={selected} /> : tr('probeDesignPanel.inspect')}
    </button>
    {hasBonuses && <div className="probe-bonus stat-label">{tr('probeDesignPanel.freeBonus')}</div>}
    <div className="probe-grid">{attributes.map(key => control(key, true))}</div>
    {open && <Dialog className="machine-dialog probe-inspector" title={title} onClose={close}>
      <div className="dialog-heading">
        <h2>{title}</h2>
        <Btn className="dialog-close" onClick={close} aria-label={tr('console.close')}><X size={16} aria-hidden="true" /></Btn>
      </div>
      <div className="machine-interior" role="region" aria-label={title} tabIndex={0}>
        {graphics && <button type="button" className="probe-pick" aria-label={tr('probeDesignPanel.next')}
          onClick={event => {
            const next = attributes[(attributes.indexOf(current) + 1) % attributes.length];
            select(tappedPart(event.target) ?? next);
          }}>
          <ProbeDiagram snap={s} selected={current} expanded />
        </button>}
        <div className="machine-notes">
          <select aria-label={tr('probeDesignPanel.system')} value={current}
            onChange={event => select(event.currentTarget.value as ProbeAttr)}>
            {attributes.map(key => <option key={key} value={key}>{tr(`probe.attributes.${key}`)}</option>)}
          </select>
          <div className="probe-grid">{control(current, false)}</div>
          <div className="stat-row">
            <span className="stat-label">{tr('probeDesignPanel.spare')}</span>
            <span className="stat-value">{localizedNumber(available)}</span>
          </div>
          <div role="status">
            <p>{tr(`probe.part.${current}`)}</p>
            {probeLevel(s, current) > s[current] && <p className="probe-bonus">
              {tr('probeDesignPanel.effective', { total: probeLevel(s, current), free: probeLevel(s, current) - s[current] })}
            </p>}
          </div>
        </div>
      </div>
    </Dialog>}
  </>;
}, (a, b) => a.available === b.available && a.snap.probeTrust === b.snap.probeTrust &&
  a.snap.projectFlags[131] === b.snap.projectFlags[131] && a.snap.activeArtifacts === b.snap.activeArtifacts &&
  PROBE_ATTRIBUTES.every(key => a.snap[key] === b.snap[key]));
