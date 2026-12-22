import { memo } from 'react';
import { localizedCompact, localizedScientific, localizedShort, localizedUtilization, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import type { ProductionForecast } from '../../game/systems/space';

const metal = 'var(--panel)';
const shade = 'var(--border)';
const hot = 'var(--accent)';

// A mineral hopper with a rising belt, a pair of drawing rolls and a
// capstan feeding a wire press. Only the stages moving material light up.
function Hopper({ running }: { running: boolean }) {
  return <g>
    <path d="M14 60V16h4v44m44 0V16h4v44M10 60h12m36 0h12" fill={shade} />
    {running && <g fill={hot} stroke={hot}>
      <path d="M13 14l4 -5 7 1 3 4m0 0 1 -6 7 -4 7 6v4m2 0 6 -6 9 1 6 5" fillOpacity=".38" />
      <path d="M31 10l4 -2 3 2m15 2h4M20 13h2" />
    </g>}
    <path d="M9 16h62L49 35v4H31v-4Z" fill={metal} />
    <path d="M71 16L49 35v4h-7v-4l9 -19Z" fill={shade} />
    <path d="M20 20h23m-18 4h16m-12 4h10m-6 4h4" opacity=".55" />
    <path d="M7 13h66v4H7Zm23 22h20v4H30Z" fill={shade} />
    <path d="M28 46H65L91 31h24v8H93L67 54H28a4 4 0 0 1 0 -8Z" fill={metal} />
    {[28, 46, 65, 92, 106].map(x => <circle key={x} cx={x} cy={x < 70 ? 50 : 35} r="2" />)}
    <path d="M73 52l17 -10m-7 18V47l14 13V39m-18 21h23" />
    {running && <g stroke={hot}>
      <path d="M34 39h11M27 45h38l26 -15h22" strokeWidth="1.5" />
      <path d="M34 44l3 -3h4l2 3m6 0 3 -2 4 2m13 -4 1 -4 6 1m15 -8 2 -4h4l3 4" fill={hot} fillOpacity=".4" />
      <path d="M77 24l10 -6m-6 -1 6 1 -2 6" strokeWidth="1.5" />
    </g>}
  </g>;
}

function DrawingMill({ running }: { running: boolean }) {
  return <g>
    <path d="M108 60v-6h130v6Zm7 -6V24h19v30m5 0V17h26v37m31 0V35h8v19m17 0V30h8v24" fill={shade} />
    <path d="M111 24h26v19h-26Zm4 3v13m5 -13v13m5 -13v13m5 -13v13" fill={metal} />
    <path d="M116 47h16m-16 3h16M111 20h25" opacity=".6" />
    <g fill={metal}>
      {[25, 44].map(y => <g key={y} transform={`translate(152 ${y})`}>
        <circle r="8.5" /><circle r="3" fill={shade} />
        <path d="M0 -5v-2M5 0h2M0 5v2M-5 0h-2" />
      </g>)}
      <circle cx="225" cy="40" r="5" /><circle cx="225" cy="40" r="1.5" />
    </g>
    <path d="M184 15h9a20 20 0 0 1 0 40h-9Z" fill={shade} />
    <circle cx="188" cy="35" r="20" fill={metal} />
    <circle cx="188" cy="35" r="16.5" />
    <g transform="translate(188 35)">
      {[0, 60, 120, 180, 240, 300].map(angle =>
        <path key={angle} transform={`rotate(${angle})`} d="M-2 -6l-1 -10h6L2 -6Z" fill={shade} />)}
      <circle r="6" fill={metal} /><circle r="2.5" fill={shade} />
    </g>
    <path d="M136 34.5H168A20 20 0 0 1 208 35H253" stroke={running ? hot : 'currentColor'}
      strokeWidth={running ? 2 : 1} strokeDasharray={running ? undefined : '3 3'} />
    {running && <path d="M165 13q11 -9 24 -8l-5 -3m5 3 -5 3M115 20h17M219 25h16l-4 -3m4 3 -4 3"
      stroke={hot} strokeWidth="1.5" />}
  </g>;
}

function WirePress({ running }: { running: boolean }) {
  return <g>
    <path d="M248 60v-7h64v7ZM255 53V14h12v39m30 0V14h10v39" fill={shade} />
    <path d="M251 13l6 -5h43l10 6v10h-59Zm0 26h60v8h-60Zm5 8h51v6h-51Z" fill={metal} />
    <path d="M301 10v14m-45 -9h9m-9 4h9m29 -4h4m-4 4h4M257 43h7m33 0h9m-38 7h23" />
    <path d="M273 24h14v7h4v4h-22v-4h4ZM243 31h9v8h-9Zm66 0h7v8h-7Z" fill={shade} />
    <circle cx="280" cy="15" r="11" fill={metal} />
    <circle cx="280" cy="15" r="7.5" fill={shade} />
    <path d="M276 11l8 8m-8 0 8 -8" />
    <circle cx="280" cy="15" r="2" fill={metal} />
    <path d="M311 45h40v5h-40Zm8 5v10m27 -10v10m-31 0h8m19 0h8" fill={shade} />
    <path d="M250 37h65" stroke={running ? hot : 'currentColor'} strokeWidth="1.6" />
    {running && <g stroke="var(--success)" strokeWidth="1.65">
      <path d="M269 35h22M261 28h1m38 0h1M320 22h13l-4 -3m4 3 -4 3" />
      <path d="M321 40h19a5 5 0 0 0 0 -10h-14a3.5 3.5 0 0 0 0 7h14a2 2 0 0 0 0 -4h-12" transform="rotate(-11 331 35)" />
    </g>}
  </g>;
}

const MillDrawing = memo(function MillDrawing({ harvesting, winding, pressing }: {
  harvesting: boolean; winding: boolean; pressing: boolean;
}) {
  return <svg viewBox="0 0 360 66" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="1.1" strokeLinejoin="round" strokeLinecap="round">
    <path d="M5 60h350M14 63h25m24 0h12m40 0h20m10 0h48m19 0h13m43 0h26m20 0h19" opacity=".55" />
    <Hopper running={harvesting} />
    <DrawingMill running={winding} />
    <WirePress running={pressing} />
  </svg>;
});

function rateText(rate: number) {
  return rate > 0 && rate < 0.01 ? localizedScientific(rate) : localizedShort(rate);
}

function Output({ label, rate }: { label: string; rate: number }) {
  const full = rate > 0 && rate < 1 ? localizedScientific(rate) : localizedCompact(rate);
  return <div title={full}>
    <dt>{label}</dt>
    <dd aria-label={full}>{rateText(rate)}</dd>
  </div>;
}

type MillReadings = Pick<ProductionForecast, 'requiredWire' | 'clips' | 'harvest' | 'winding'> & { powered: boolean };

function Supply({ flow }: { flow: MillReadings }) {
  if (flow.requiredWire <= 0) {
    return <div>
      <dt>{flow.powered ? tr('wireMill.noFactories') : tr('wireMill.noPower')}</dt>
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
    <dt>{tr('wireMill.demandMet')}</dt>
    <dd>
      <span role="meter" aria-label={tr('wireMill.demand')} aria-valuenow={100 * ratio} aria-valuemin={0}
        aria-valuemax={100} aria-valuetext={detail}>{reading}</span>
    </dd>
  </div>;
}

export const WireMill = memo(function WireMill(flow: MillReadings) {
  useLocale();
  return <div className="wire-mill" role="group" aria-label={tr('wireMill.projected')}>
    <MillDrawing harvesting={flow.harvest > 0} winding={flow.winding > 0} pressing={flow.clips > 0} />
    <dl>
      <Output label={tr('spacePanel.matterSec')} rate={flow.harvest} />
      <Output label={tr('spacePanel.wireSec')} rate={flow.winding} />
      <Supply flow={flow} />
    </dl>
  </div>;
});
