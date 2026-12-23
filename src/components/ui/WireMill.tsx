import { memo, useState } from 'react';
import { X } from 'lucide-react';
import { localizedCompact, localizedScientific, localizedShort, localizedUtilization, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import type { ProductionForecast } from '../../game/systems/space';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { description, DroneLine, steps, type Step } from '../wire/DroneLine';
import { activity, HANDOFF, type Route } from '../wire/transfer';
import { Btn } from './Btn';
import { Dialog } from './Dialog';

function rateText(rate: number) {
  return rate > 0 && rate < 0.01 ? localizedScientific(rate) : localizedShort(rate);
}

function Output({ stage, label, rate }: { stage: string; label: string; rate: number }) {
  const full = rate > 0 && rate < 1 ? localizedScientific(rate) : localizedCompact(rate);
  return <div title={full}>
    <dt><b>{stage}</b><span>{label}</span></dt>
    <dd aria-label={full}>{rateText(rate)}</dd>
  </div>;
}

type MillReadings = Pick<ProductionForecast, 'requiredWire' | 'clips' | 'harvest' | 'winding'> & { powered: boolean };

function Supply({ flow }: { flow: MillReadings }) {
  if (flow.requiredWire <= 0) {
    return <div>
      <dt><b>{tr('wireMill.factory')}</b><span>{flow.powered ? tr('wireMill.noFactories') : tr('wireMill.noPower')}</span></dt>
      <dd>—</dd>
    </div>;
  }
  const ratio = flow.clips / flow.requiredWire;
  const filled = flow.clips === flow.requiredWire;
  const reading = localizedUtilization(ratio, 1);
  const detail = tr('wireMill.capacity', {
    supplied: reading, output: rateText(flow.clips * 100), capacity: rateText(flow.requiredWire * 100),
  });
  return <div title={detail} data-supplied={filled ? 'full' : flow.clips > 0 ? 'partial' : 'none'}>
    <dt><b>{tr('wireMill.factory')}</b><span>{tr('wireMill.demandMet')}</span></dt>
    <dd>
      <span role="meter" aria-label={tr('wireMill.demand')} aria-valuenow={100 * ratio} aria-valuemin={0}
        aria-valuemax={100} aria-valuetext={detail}>{reading}</span>
    </dd>
  </div>;
}

const Readings = memo(function Readings(flow: MillReadings & { orbit: boolean }) {
  useLocale();
  return <dl>
    <Output stage={tr('wireMill.harvesters')} label={tr('spacePanel.matterSec')} rate={flow.harvest} />
    <Output stage={tr(flow.orbit ? 'spacePanel.wireProbes' : 'wireMill.winders')}
      label={tr('spacePanel.wireSec')} rate={flow.winding} />
    <Supply flow={flow} />
  </dl>;
});

interface Props {
  snap: DisplaySnapshot;
  line: ProductionForecast;
  complete: boolean;
}

function Rate({ label, rate, net }: { label: string; rate: number; net?: boolean }) {
  const sign = rate < 0 ? '−' : net && rate > 0 ? '+' : '';
  return <div className="stat-row">
    <dt className="stat-label">{label}</dt>
    <dd className="stat-value">{sign}{rateText(Math.abs(rate))}</dd>
  </div>;
}

function Inspection({ route, line, ticks, onClose }: {
  route: Route; line: ProductionForecast; ticks: number; onClose: () => void;
}) {
  const [step, setStep] = useState<Step>('live');
  const output = line.clips * 100;
  return <Dialog className="machine-dialog wire-inspection" title={tr('spacePanel.wireProduction')} onClose={onClose}>
    <div className="dialog-heading">
      <h2>{tr('spacePanel.wireProduction')}</h2>
      <Btn className="dialog-close" onClick={onClose} aria-label={tr('console.close')}><X size={16} aria-hidden="true" /></Btn>
    </div>
    <div className="machine-views" role="group" aria-label={tr('wireMill.views')}>
      {steps.map(view => <Btn key={view} onClick={() => setStep(view)} aria-pressed={step === view}>
        {tr(`wireMill.${view}`)}
      </Btn>)}
    </div>
    <div className="machine-interior" tabIndex={0}>
      <div className="wire-view">
        <DroneLine {...route} ticks={step === 'live' ? ticks : HANDOFF} step={step} />
        <p role="status">{description(route, step)}</p>
      </div>
      <div className="machine-notes">
        <dl className="machine-readings">
          <Rate label={tr('spacePanel.matterSec')} rate={line.harvest} />
          <Rate label={tr('spacePanel.wireSec')} rate={line.winding} />
          <Rate label={tr('businessPanel.clipsSec')} rate={output} />
        </dl>
        <h3>{tr('wireMill.reserve')}</h3>
        <dl>
          <Rate label={tr('wireMill.inStock')} rate={line.harvest - line.winding} net />
          <Rate label={tr('businessPanel.wire')} rate={line.winding - output} net />
        </dl>
      </div>
    </div>
  </Dialog>;
}

export function WireMill({ snap: s, line, complete }: Props) {
  useLocale();
  const [open, setOpen] = useState(false);
  const route: Route = {
    orbit: s.spaceFlag === 1,
    harvester: activity(s.harvesterLevel, line.harvest),
    winder: activity(s.wireDroneLevel, line.winding),
    factory: activity(s.factoryLevel, line.clips),
    source: line.available > 0, matter: s.acquiredMatter > 0, wire: s.wire > 0,
  };
  const ticks = line.harvest > 0 || line.winding > 0 || line.clips > 0 ? s.ticks : HANDOFF;
  return <>
    <div className={complete ? 'wire-mill' : 'drone-yard'} role="group" aria-label={tr('wireMill.projected')}>
      <button type="button" className="wire-open" aria-haspopup="dialog" aria-label={tr('wireMill.inspect')}
        onClick={event => { event.currentTarget.focus({ preventScroll: true }); setOpen(true); }}>
        <DroneLine {...route} ticks={open ? HANDOFF : ticks} />
      </button>
      {complete && <Readings orbit={route.orbit} harvest={line.harvest} winding={line.winding}
        clips={line.clips} requiredWire={line.requiredWire} powered={line.power > 0} />}
    </div>
    {open && <Inspection route={route} line={line} ticks={ticks} onClose={() => setOpen(false)} />}
  </>;
}
