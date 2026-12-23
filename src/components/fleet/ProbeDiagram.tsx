import { memo } from 'react';
import { PROBE_ATTRIBUTES, probeLevel, type ProbeAttr } from '../../game/probes';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { Collector, Engines, Fabricator, Replicator, Sensors, Shield, Turret, WireBay } from './ProbeModules';

const ink = 'var(--craft-ink)';
const shadow = 'var(--craft-shadow)';
const metal = 'var(--craft-metal)';
const plate = 'var(--craft-plate)';
const hot = 'var(--accent)';

function ArrayWing() {
  return <g>
    <path d="M80 -28L99 -10H119M106 -28L86 -10H71" stroke={metal} strokeWidth="2" />
    <path d="M94 -20V-30H100V-20Z" fill={plate} />
    <rect x="80" y="-71" width="32" height="46" rx="1" fill={metal} />
    <rect x="82" y="-69" width="28" height="42" fill={shadow} />
    <path d="M89 -69V-27M96 -69V-27M103 -69V-27M82 -62H110M82 -55H110M82 -48H110M82 -41H110M82 -34H110"
      stroke={metal} strokeWidth=".9" />
    <path d="M80 -49H112V-46H80ZM94 -71H98V-25H94Z" fill={plate} />
    <path d="M92 -26H100V-21H92Z" fill={hot} />
  </g>;
}

// Side elevation. Power, control and the launch frame are permanent.
// Empty hardpoints stay visible before the first allocation.
const Chassis = memo(function Chassis({ flight = false }: { flight?: boolean }) {
  return <g transform="translate(0 80)">
    {!flight && <g stroke="currentColor" opacity=".55" strokeWidth=".9">
      <path d="M6 -63v-10h10M6 63v10h10M354 63v10h-10M6 0H354" strokeDasharray="11 5 1 5" />
      <path d="M180 -76v9m0 135v9M168 -72h24m-24 144h24" />
    </g>}
    <ArrayWing /><g transform="scale(1 -1)"><ArrayWing /></g>
    <path d="M71 -15H248L268 -11 281 -6V6L268 11 248 15H71Z" fill={shadow} />
    <path d="M243 -14L266 -9 275 -5H245M243 5H275L266 9 243 14" fill={plate} />
    <path d="M69 -23H77L82 -13V13L77 23H69Z" fill={metal} />
    <path d="M73 -20V19M259 0h17" stroke={hot} strokeWidth="2.6" />
    <path d="M79 -11H133V11H79Z" fill={ink} />
    <path d="M79 -6H127M79 6H127" stroke={plate} strokeWidth="2.4" />
    <path d="M79 0H135" stroke={hot} strokeWidth="2" />
    <path d="M104 -13H126L134 -23H233L243 -15V15L233 23H134L126 13H104Z" fill={metal} />
    <path d="M127 -12L134 -22H232L241 -14H142L138 -12Z" fill={plate} stroke="none" />
    <path d="M128 9L139 20H232L242 10V16L232 23H134L126 13Z" fill={shadow} />
    <path d="M117 -17V17H96V-17ZM90 -13H96V13H90Z" fill={plate} />
    <path d="M99 -12h14m-14 5h14m-14 5h14m-14 5h14m-14 5h14m-14 5h14" strokeWidth="2.8" />
    <path d="M119 -13V13H125V-13ZM127 -11L137 -19H149V-14H139L130 -6" fill={ink} />
    <path d="M141 -10H219V10H141L135 4V-4Z" fill={shadow} />
    <path d="M151 -6H215V6H151Z" fill={metal} />
    <path d="M157 0H206" strokeWidth="6" strokeDasharray="2 4" />
    <path d="M136 12l-6 -6m13 6 -6 -6m13 6 -6 -6" stroke={hot} strokeWidth="2.4" />
    <path d="M118 -23H174V-19H118ZM141 19H191V23H141ZM207 19H228V23H207Z" fill={shadow} />
    <path d="M122 -21h8m4 0h12M149 21h13m4 0h6m40 0h7" stroke={plate} strokeWidth="1.3" />
    <path d="M218 -13H230L237 -6V6L230 13H218L212 7V-7Z" fill={ink} />
    <circle cx="224.5" r="9" fill={metal} /><circle cx="224.5" r="6.5" fill={shadow} />
    <circle cx="224.5" r="3.5" fill="var(--success)" />
    <path d="M137 -16h7M198 -18h16M222 -18h5" stroke={hot} strokeWidth="2" />
    <path d="M142 -4h.1m-.1 4h.1m-.1 4h.1" stroke="var(--success)" strokeWidth="2" />
  </g>;
});

// One set of bounds for the selection brackets and the empty sockets.
const mounts = {
  probeSpeed:  { Part: Engines,    x: 69, y: 80, box: [9,  48, 66, 64] },
  probeNav:    { Part: Sensors,    x: 279, y: 80, box: [279, 49, 76, 62] },
  probeRep:    { Part: Replicator, x: 146, y: 57, box: [112, 10, 68, 49] },
  probeHaz:    { Part: Shield,     x: 252, y: 80, box: [230, 43, 49, 74] },
  probeFac:    { Part: Fabricator, x: 183, y: 81, box: [152, 60, 62, 40] },
  probeHarv:   { Part: Collector,  x: 219, y: 101, box: [205, 101, 86, 43] },
  probeWire:   { Part: WireBay,    x: 166, y: 103, box: [134, 101, 64, 37] },
  probeCombat: { Part: Turret,     x: 214, y: 57, box: [193, 20, 78, 39] },
} as const;

// Reuse the actual fitted hardware in flight without the inspector's hit targets.
export const FlyingProbe = memo(function FlyingProbe({ snap }: { snap: DisplaySnapshot }) {
  return <g fill="none" stroke={ink} strokeWidth="2.1">
    <Chassis flight />
    {PROBE_ATTRIBUTES.map(key => {
      if (key === 'probeCombat' && snap.projectFlags[131] !== 1) return null;
      const { Part, x, y } = mounts[key];
      const level = probeLevel(snap, key);
      return <g key={key} transform={`translate(${x} ${y})`} data-flight-module={key} data-level={level}>
        <Part level={level} />
      </g>;
    })}
  </g>;
}, ({ snap: a }, { snap: b }) => a.projectFlags[131] === b.projectFlags[131] &&
  PROBE_ATTRIBUTES.every(key => probeLevel(a, key) === probeLevel(b, key)));

export function tappedPart(target: EventTarget) {
  if (!(target instanceof Element)) return;
  const part = target.closest('[data-probe-part]')?.getAttribute('data-probe-part') ?? target.getAttribute('data-socket');
  return PROBE_ATTRIBUTES.find(key => key === part);
}

interface Props {
  snap: DisplaySnapshot;
  selected: ProbeAttr | null;
  expanded?: boolean;
}

export function ProbeDiagram({ snap: s, selected, expanded }: Props) {
  const visible = PROBE_ATTRIBUTES.filter(key => key !== 'probeCombat' || s.projectFlags[131] === 1);
  return <svg className="probe-print" viewBox="0 0 360 162" aria-hidden="true"
    fill="none" stroke={ink} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
    <Chassis />
    {/* Empty space selects the socket. Visible hardware takes priority at shared edges. */}
    {visible.map(key => {
      const [x, y, w, h] = mounts[key].box;
      return <rect key={key} data-socket={key} x={x} y={y} width={w} height={h} fill="transparent" stroke="none" />;
    })}
    {visible.map(key => {
      const { Part, x, y } = mounts[key];
      const level = probeLevel(s, key);
      return <g key={key} data-probe-part={key} data-level={level} data-selected={key === selected || undefined}>
        <g transform={`translate(${x} ${y})`}><Part level={level} /></g>
      </g>;
    })}
    {selected && <Brackets attribute={selected} />}
    {!expanded && <g transform="translate(341 16)" stroke="currentColor" strokeWidth="1.8">
      <circle r="6.5" /><path d="M5 5l5 5M-3 0h6M0 -3v6" />
    </g>}
  </svg>;
}

function Brackets({ attribute }: { attribute: ProbeAttr }) {
  const [x, y, w, h] = mounts[attribute].box;
  const d = `M0 9V0H9M${w - 9} 0H${w}V9M0 ${h - 9}V${h}H9M${w - 9} ${h}H${w}V${h - 9}`;
  return <g pointerEvents="none" transform={`translate(${x} ${y})`}>
    <path d={d} stroke="var(--chart-bg)" strokeWidth="4" />
    <path d={d} stroke={hot} strokeWidth="2" />
  </g>;
}
