import { memo, useRef, useState } from 'react';
import { A, hasActiveArtifact } from '../../game/artifacts';
import { TICK_MS } from '../../game/engine';
import { autonomousDurationText } from '../../game/offline';
import { autoClipperOutput, megaClipperOutput } from '../../game/production';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { localizedCompact, localizedNumber, tr, translate } from '../../i18n';
import { useLocale } from '../../i18n/react';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { WireMarket } from '../panels/WireMarket';
import { Btn } from '../ui/Btn';
import { Dialog } from '../ui/Dialog';
import { MakePaperclip } from '../ui/MakePaperclip';
import { MachineDrawing } from '../Workshop';
import { machine, type InspectionRequest, type View } from './machine';
import { rateText } from './rateText';

const views: View[] = ['whole', 'wire', 'drive', 'press', 'belt'];
const fittings = {
  whole: [],
  wire: [7, 8, 9, 10, 1001, 26],
  drive: [1, 4, 5],
  press: [16, 22, 23, 24, 25],
  belt: [],
} as const;

type FittingsProps = {
  view: View;
  flags: DisplaySnapshot['projectFlags'];
  arm: number;
  twin: boolean;
};

const Fittings = memo(function Fittings({ view, flags, arm, twin }: FittingsProps) {
  useLocale();
  const installed = fittings[view].filter(id => flags[id]);
  if (!installed.length) return null;
  return <dl className="machine-fittings">
    {installed.map(id => <div key={id}>
      <dt>{tr(`projects.${id}.title`).trim()}</dt>
      <dd>{id === 26 ? tr(arm ? 'workshop.armOn' : 'workshop.armOff') :
        id === 1 && twin ? tr('workshop.rolls') : tr(`workshop.part.${id}`)}</dd>
    </div>)}
  </dl>;
});

function description(view: View, s: DisplaySnapshot, megaStage: number) {
  if (view === 'belt') return tr(s.clipmakerLevel || s.megaClipperLevel ? 'workshop.output' : 'workshop.indexing');
  if (view === 'wire') return tr('workshop.feed');
  if (view === 'press') {
    if (s.megaClipperLevel) return tr(megaStage >= 2 ? 'workshop.hydraulic' : 'workshop.ram');
    return tr(s.megaClipperFlag ? 'workshop.mount' : 'workshop.single');
  }
  if (s.megaClipperLevel) return tr(view === 'drive' ? 'workshop.rollers' : 'workshop.twin');
  return tr(s.clipmakerLevel ? 'workshop.powered' : 'workshop.manual');
}

function Reading({ label, value }: { label: string; value: string }) {
  return <div className="stat-row">
    <dt className="stat-label">{label}</dt>
    <dd className="stat-value">{value}</dd>
  </div>;
}

function Readings({ view, snap: s }: { view: View; snap: DisplaySnapshot }) {
  const auto = autoClipperOutput(s);
  const mega = megaClipperOutput(s);
  const full = auto + mega;
  const wireMs = s.wire >= 1 && full > 0 ? s.wire / full * TICK_MS : 0;
  return <dl className="machine-readings">
    {(view === 'whole' || view === 'wire') &&
      <Reading label={tr('businessPanel.wire')} value={s.wire < 1e7
        ? localizedNumber(Math.floor(s.wire)) : localizedCompact(s.wire)} />}
    {view === 'wire' &&
      <Reading label={tr('workshop.perSpool')} value={localizedNumber(s.wireSupply)} />}
    {view === 'drive' && s.autoClipperFlag === 1 &&
      <Reading label={tr('manufacturingPanel.autoclippers')} value={localizedNumber(s.clipmakerLevel)} />}
    {view === 'belt' &&
      <Reading label={tr('businessPanel.clipsProduced')} value={localizedCompact(s.clips)} />}
    {(view === 'press' || view === 'belt') &&
      <Reading label={tr('workshop.lanes')} value={localizedNumber(s.megaClipperLevel > 0 ? 2 : 1)} />}
    {view === 'press' && s.megaClipperFlag === 1 &&
      <Reading label={tr('manufacturingPanel.megaclippers')} value={localizedNumber(s.megaClipperLevel)} />}
    {view === 'drive' && s.autoClipperFlag === 1 &&
      <Reading label={tr('manufacturingPanel.each')} value={rateText(autoClipperOutput(s, 1))} />}
    {view === 'press' && s.megaClipperFlag === 1 &&
      <Reading label={tr('manufacturingPanel.each')} value={rateText(megaClipperOutput(s, 1))} />}
    {((view === 'whole' || view === 'belt') && full > 0 || view === 'drive' && auto > 0) &&
      <Reading label={tr('manufacturingPanel.rate')} value={rateText(view === 'drive' ? auto : full)} />}
    {(view === 'whole' || view === 'wire') && wireMs > 0 && Number.isFinite(wireMs) &&
      <Reading label={tr('workshop.wireTime')} value={translate(autonomousDurationText(wireMs))} />}
    {view === 'wire' && <Reading label={tr('businessPanel.funds')} value={'$' + localizedNumber(s.funds, 2)} />}
  </dl>;
}

interface Props extends InspectionRequest {
  snap: DisplaySnapshot;
  onClose: () => void;
}

export function Inspection({ snap, gear, initialView, onClose }: Props) {
  useLocale();
  const reduced = useReducedMotion();
  const [view, setView] = useState(initialView);
  const interior = useRef<HTMLDivElement>(null);
  const title = tr('workshop.title');
  const drawing = machine(snap, reduced, gear);
  return <Dialog title={title} onClose={onClose} className="machine-dialog">
    <div className="dialog-heading">
      <h2>{title}</h2>
      <Btn className="dialog-close" onClick={onClose}>{tr('console.close')}</Btn>
    </div>
    <div className="machine-views" role="group" aria-label={tr('workshop.views')}>
      {views.map(id =>
        <Btn key={id} aria-pressed={view === id} variant={view === id ? 'primary' : 'default'}
          onClick={() => {
            setView(id);
            interior.current?.scrollTo(0, 0);
          }}>{tr(`workshop.${id}`)}</Btn>)}
    </div>
    <div ref={interior} className="machine-interior" tabIndex={0} role="region" aria-label={tr(`workshop.${view}`)}>
      <div className="machine-figure">
        <MachineDrawing focus={view} moving={!reduced} {...drawing} />
      </div>
      <div className="machine-notes">
        <MakePaperclip available={snap.wire >= 1} />
        <Readings view={view} snap={snap} />
        {view === 'wire' && <WireMarket cost={snap.wireCost} basePrice={snap.wireBasePrice}
          canAfford={snap.funds >= snap.wireCost} portal={hasActiveArtifact(snap, A.UNSTABLE_WIRE_PORTAL)}
          buyer={null} history={null} />}
        {snap.wire < 1 && <p className="market-warning" role="status">
          {tr(view === 'wire' ? 'workshop.noWire' : 'workshop.empty')}
        </p>}
        <p>{description(view, snap, drawing.megaStage)}</p>
        <Fittings view={view} flags={snap.projectFlags} arm={snap.wireBuyerStatus} twin={snap.megaClipperLevel > 0} />
      </div>
    </div>
  </Dialog>;
}
