import { memo, useRef, useState } from 'react';
import { useGraphics } from '../../browser/display';
import { X } from 'lucide-react';
import { localizedCompact, localizedScientific, localizedShort, localizedUtilization, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import type { ProductionForecast } from '../../game/systems/space';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { description, DroneLine, steps, type LineRoute, type Step } from '../wire/DroneLine';
import { orbitDrive } from '../wire/orbitFlow';
import { activity, HANDOFF } from '../wire/transfer';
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

function demandMeter(clips: number, requiredWire: number, powered: boolean) {
  if (requiredWire <= 0) return { idle: tr(powered ? 'wireMill.noFactories' : 'wireMill.noPower') };
  const ratio = clips / requiredWire;
  const reading = localizedUtilization(ratio, 1);
  const detail = tr('wireMill.capacity', {
    supplied: reading, output: rateText(clips * 100), capacity: rateText(requiredWire * 100),
  });
  const meter = <span role="meter" aria-label={tr('wireMill.demand')} aria-valuenow={100 * ratio}
    aria-valuemin={0} aria-valuemax={100} aria-valuetext={detail}>{reading}</span>;
  return { ratio, detail, meter, state: clips === requiredWire ? 'full' : clips > 0 ? 'partial' : 'none' };
}

function Supply({ flow }: { flow: MillReadings }) {
  const demand = demandMeter(flow.clips, flow.requiredWire, flow.powered);
  return <div title={demand.detail} data-supplied={demand.state}>
    <dt><b>{tr('wireMill.factory')}</b><span>{demand.idle ?? tr('wireMill.demandMet')}</span></dt>
    <dd>{demand.meter ?? '—'}</dd>
  </div>;
}

// The press can use the whole delivery without putting a single unit in
// storage. State the shortfall separately from the change in stored wire.
function supplyNote(line: ProductionForecast) {
  if (line.wire > 0 && line.wire < 1) return tr('wireMill.minimum');
  if (line.clips < line.requiredWire) {
    return tr('wireMill.shortfall', { rate: rateText((line.requiredWire - line.clips) * 100) });
  }
  const used = line.clips * 100;
  if (line.winding < used) return tr('wireMill.drawdown', { rate: rateText(used - line.winding) });
  return tr(line.winding === used ? 'wireMill.direct' : 'wireMill.surplus');
}

function FactorySupply({ line }: { line: ProductionForecast }) {
  const demand = demandMeter(line.clips, line.requiredWire, line.power > 0);
  if (demand.ratio === undefined) return <div className="stat-row factory-supply">
    <span className="stat-label">{tr('wireMill.factory')}</span>
    <span className="stat-value">{demand.idle}</span>
  </div>;
  return <div className="factory-supply" data-supplied={demand.state}>
    <div className="stat-row">
      <span className="stat-label">{tr('wireMill.demand')}</span>
      {demand.meter}
    </div>
    <div className="factory-scale" aria-hidden="true">
      <div style={{ width: `${demand.ratio * 100}%` }} />
    </div>
    <p>{supplyNote(line)}</p>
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

function OrbitCounts({ snap, step }: { snap: DisplaySnapshot; step: Step }) {
  const stages = [
    [tr('wireMill.harvesters'), snap.harvesterLevel, step === 'pass'],
    [tr('spacePanel.wireProbes'), snap.wireDroneLevel, step === 'wind' || step === 'load'],
    [tr('wireMill.factory'), snap.factoryLevel, step === 'press' || step === 'load'],
  ] as const;
  return <div className="orbit-counts">
    {stages.map(([label, level, selected]) => <div key={label} data-selected={selected || undefined}>
      <span>{label}</span>
      <b title={localizedCompact(Math.floor(level))}>{localizedShort(Math.floor(level))}</b>
    </div>)}
  </div>;
}

function Inspection({ route, line, ticks, snap, onClose }: {
  snap: DisplaySnapshot;
  route: LineRoute; line: ProductionForecast; ticks: number; onClose: () => void;
}) {
  const [step, setStep] = useState<Step>('live');
  const graphics = useGraphics();
  const interior = useRef<HTMLDivElement>(null);
  const output = line.clips * 100;
  return <Dialog className="machine-dialog wire-inspection" title={tr('spacePanel.wireProduction')} onClose={onClose}>
    <div className="dialog-heading">
      <h2>{tr('spacePanel.wireProduction')}</h2>
      <Btn className="dialog-close" onClick={onClose} aria-label={tr('console.close')}><X size={16} aria-hidden="true" /></Btn>
    </div>
    <div className="machine-views" role="group" aria-label={tr('wireMill.views')}>
      {steps.map(view => <Btn key={view} aria-pressed={step === view} onClick={() => {
        setStep(view);
        interior.current?.scrollTo(0, 0);
      }}>
        {tr(`wireMill.${view}`)}
      </Btn>)}
    </div>
    <div ref={interior} className="machine-interior" tabIndex={0} role="region" aria-label={tr(`wireMill.${step}`)}>
      <div className="wire-view">
        {graphics && <DroneLine {...route} ticks={ticks} step={step} />}
        {route.orbit && <OrbitCounts snap={snap} step={step} />}
        <p role="status">{description(route, step)}</p>
      </div>
      <div className="machine-notes">
        <h3>{tr('wireMill.projected')}</h3>
        <dl className="machine-readings">
          <Rate label={tr('spacePanel.matterSec')} rate={line.harvest} />
          <Rate label={tr('spacePanel.wireSec')} rate={line.winding} />
          <Rate label={tr('wireMill.factoryRate')} rate={output} />
        </dl>
        <FactorySupply line={line} />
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
  const graphics = useGraphics();
  const [open, setOpen] = useState(false);
  const route: LineRoute = {
    fleet: s.spaceFlag === 1 ? tr('wireMill.fleet', { count: localizedShort(Math.floor(s.probeCount)) }) : '',
    ...orbitDrive(s, line),
    orbit: s.spaceFlag === 1,
    secondHarvester: s.harvesterLevel >= 2,
    secondWinder: s.wireDroneLevel >= 2,
    secondFactory: s.factoryLevel >= 2,
    harvester: activity(s.harvesterLevel, line.harvest),
    winder: activity(s.wireDroneLevel, line.winding),
    factory: activity(s.factoryLevel, line.clips),
    source: line.available > 0, matter: s.acquiredMatter > 0, wire: s.wire > 0,
  };
  const ticking = line.harvest > 0 || line.winding > 0 || line.clips > 0 || (route.orbit && route.cruise > 0);
  const ticks = ticking ? s.ticks : HANDOFF;
  return <>
    <div className={complete ? 'wire-mill' : 'drone-yard'} role="group" aria-label={tr('wireMill.projected')}>
      <button type="button" className="wire-open" aria-haspopup="dialog" aria-label={tr('wireMill.inspect')}
        onClick={event => { event.currentTarget.focus({ preventScroll: true }); setOpen(true); }}>
        {graphics ? <DroneLine {...route} ticks={ticks} /> : tr('wireMill.inspect')}
      </button>
      {complete && <Readings orbit={route.orbit} harvest={line.harvest} winding={line.winding}
        clips={line.clips} requiredWire={line.requiredWire} powered={line.power > 0} />}
    </div>
    {open && <Inspection snap={s} route={route} line={line} ticks={ticks} onClose={() => setOpen(false)} />}
  </>;
}
