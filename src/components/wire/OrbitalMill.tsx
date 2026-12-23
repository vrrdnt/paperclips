import { memo } from 'react';
import { at, Clip, Ore, Reel } from './Cargo';
import { BIN, SPACE_PORT, type Activity, type Route, type Transfer } from './transfer';

// This line has no floor. Each module holds station on the transfer axis.
// The ore, completed bobbin and departing clip travel through its collars.
const Sky = memo(function Sky({ source }: { source: boolean }) {
  return <g stroke="currentColor" strokeWidth="1">
    <path opacity=".52" d="M6 13h1m20 10h.5m90 -9v3m-1.5 -1.5h3M106 26h1m30 4h1M125 103h1m14 -20h1M216 9h1m12 9v4m-2 -2h4M253 8h1m-34 97h1M40 93h1m-32 16h1m84 -4h1m174 6h1M338 82h1m10 -49h1M322 21h1" />
    <path opacity=".38" d="M0 117Q42 102 108 120M0 113Q48 98 123 120M262 120Q323 113 360 84M299 120Q338 111 360 94" />
    {source && <g strokeWidth="1.15">
      <path d="M-3 29 11 26 27 36 33 51 30 66 19 80 6 84 -3 81" fill="var(--mill-shade)" />
      <path d="M-2 34 9 33 19 42 15 51 29 61 17 72 4 73 -2 69" fill="var(--chart-bg)" />
      <path d="M11 26 9 33M19 42l8 -6M0 53l8 -6 7 4M8 47l-2 -7M0 65l12 -8 10 11M17 72l2 8" opacity=".75" />
      <path d="M19 42l9 3 5 6 -3 9 -5 -5 -8 -4Z" fill="var(--accent)" stroke="var(--mill-ink)" />
      <path d="M9 32l10 10m-4 23 5 2" stroke="var(--accent)" />
    </g>}
  </g>;
});

function ArrayWing({ x, y, active }: { x: number; y: number; active: boolean }) {
  return <g transform={`translate(${x} ${y})`} strokeWidth="1">
    <path d="M-20 -6H20V6H-20Z" fill="var(--chart-bg)" />
    <path d="M-13 -6V6m6 -12V6M0 -6V6M7 -6V6M13 -6V6M-20 0H20" opacity=".72" />
    <path d="M-20 -6H20" stroke={active ? 'var(--accent)' : 'currentColor'} strokeWidth="1.5" />
  </g>;
}

const Harvester = memo(function Harvester({ status }: { status: Activity }) {
  if (status === 'absent') return null;
  const on = status === 'working';
  return <g data-craft="harvester" stroke="currentColor">
    <path d="M70 18V94M77 18V94M70 20l7 7 -7 7 7 7M70 71l7 7 -7 7 7 7" strokeWidth="1.1" />
    <ArrayWing x={73} y={16} active={on} />
    <ArrayWing x={73} y={96} active={on} />
    <path d="M48 40 62 47H86L94 44V68L86 65H62L48 72Z" fill="var(--mill-shade)" />
    <path d="M48 40Q37 56 48 72M54 43Q44 56 54 69" />
    <path d="M61 45V67M83 46V66M87 46V66" strokeWidth="2.5" />
    <path d="M66 43H80V69H66Z" fill="var(--chart-bg)" />
    <path d="M70 48h6m-6 4h6m-6 8h6m-6 4h6" />
    {on && <path d="M33 53l22 -4m-22 10 22 4M55 56h55m10 0h30" stroke="var(--accent)" strokeWidth="1.3" />}
  </g>;
});

const DrawRing = memo(function DrawRing({ status }: { status: Activity }) {
  if (status === 'absent') return null;
  const on = status === 'working';
  const paint = on ? 'var(--accent)' : 'currentColor';
  return <g data-craft="wire" stroke="currentColor" strokeWidth="1.15">
    <path d="M170 16V96M181 16V96" strokeWidth="3" />
    <ArrayWing x={175} y={13} active={on} />
    <ArrayWing x={175} y={99} active={on} />
    <circle cx="175" cy="56" r="31" fill="var(--chart-bg)" />
    <circle cx="175" cy="56" r="27" strokeDasharray="2 5.07" strokeWidth="4" />
    <circle cx="175" cy="56" r="23" />
    <path d="M143 45H153L161 39H184L192 46H204V66H192L184 73H161L153 67H143Z" fill="var(--mill-shade)" />
    <path d="M145 50H159L164 45H181L187 51H199V61H187L181 67H164L159 62H145Z" fill="var(--chart-bg)" />
    <path d="M166 34a24 24 0 0 1 18 0M166 78a24 24 0 0 0 18 0" strokeWidth="2.6" stroke={paint} />
    <path d="M139 45H146V67H139ZM185 45V67" fill="var(--chart-bg)" />
    <path d="M142 49V63M149 54v4m6 -4v4" stroke={paint} />
    {[-1, 1].map(side => <g key={side} transform={`translate(170 ${56 + side * 5})`}>
      <circle r="4.4" fill="var(--mill-shade)" /><circle r="1.2" fill={paint} stroke="none" />
    </g>)}
    <path d="M179 51V61" strokeWidth="3" />
  </g>;
});

const Foundry = memo(function Foundry({ status }: { status: Activity }) {
  if (status === 'absent') return null;
  const paint = status === 'working' ? 'var(--accent)' : 'currentColor';
  return <g stroke="currentColor">
    <path d="M263 29 275 16H300L310 29V83L301 96H275L263 83Z" fill="var(--chart-bg)" />
    <path d="M270 29l8 -9h20l7 9m-35 54 8 9h20l7 -9" strokeWidth="2.6" />
    <path d="M269 29H307L320 42V70L307 83H269L256 70V42Z" fill="var(--mill-shade)" />
    <path d="M264 35H309M264 77H309M267 29V83M307 29V83" />
    <path d="M257 43H318V69H257Z" fill="var(--chart-bg)" />
    <path d="M260 49H271V63H260ZM316 45H323V67H316Z" fill="var(--mill-shade)" />
    <path d="M273 39h12m3 0h11M273 73h27" stroke={paint} strokeWidth="2" />
    <path d="M277 62H302V67H277ZM275 45h27" fill="var(--mill-metal)" />
    <path d="M312 47v18m11 -18h5v4m-5 14h5v-4" strokeWidth="2" />
    <path d="M259 38V32L251 25M252 19l-6 6 12 2" fill="var(--chart-bg)" />
    <path d="M281 89h14m-12 -66h10" stroke={status === 'working' ? 'var(--success)' : 'currentColor'} strokeWidth="2" />
  </g>;
});

export function OrbitalMill({ route, frame, isolate }: { route: Route; frame: Transfer; isolate: boolean }) {
  const { size, ore, t, lead, clip, wind, load, fill, press, docked } = frame;
  const working = route.factory === 'working';
  return <>
    <Sky source={route.source} />
    <g stroke="currentColor" strokeWidth="1.2">
      <path d="M98 56h38" opacity=".55" strokeDasharray="2 5" />
      {(route.harvester === 'working' || route.winder === 'working') && <path d="M99 52l4 4 -4 4" />}
      {!isolate && <>
        <path d="M210 56h42m78 0h25" opacity=".55" strokeDasharray="2 5" />
        {route.winder === 'working' && <path d="M217 52l4 4 -4 4" />}
        <path d="M210 40H251V44H210ZM210 68H251V72H210Z" fill="var(--mill-shade)" />
        <path d="M226 40V44m7 -4V44M226 68V72m7 -4V72" />
      </>}
      {route.matter && <g data-reserve="matter">
        <path d="M115 67V72M102 74l4 -4h18l4 4v18l-4 4h-18l-4 -4Z" fill="var(--chart-bg)" />
        <g transform={at(BIN)}><Ore /></g>
      </g>}
      {!isolate && route.wire && <g data-reserve="wire">
        <path d="M229 72V83M214 82h30v20h-30Z" fill="var(--chart-bg)" />
        <g transform="translate(229 92) scale(.71)" stroke="var(--mill-ink)"><Reel fill={1} turn={0} /></g>
      </g>}
    </g>
    <Harvester status={route.harvester} />
    <DrawRing status={route.winder} />
    <Foundry status={route.factory} />
    {size > 0 && <g data-cargo="matter" transform={`${at(ore)} scale(${size})`}><Ore /></g>}
    {!isolate && docked && <g data-docked="" transform={`${at(SPACE_PORT)} scale(${1 - frame.eject} 1)`}>
      <Reel fill={fill} turn={working ? t * .75 : 0} />
    </g>}
    {frame.carrying && <g data-cargo="wire" transform={at(load)} opacity={frame.core}>
      <Reel fill={wind} turn={wind * 180} />
    </g>}
    {route.winder === 'working' && t >= 209 && t <= 280 &&
      <path d={`M158 56H179L196 ${53 - wind * 6}`} stroke="var(--mill-cable)" strokeWidth="1.8" />}
    {lead > 0 && <path d="M196 47H255L264 56" stroke="var(--mill-cable)" strokeWidth="1.6"
      pathLength="1" strokeDasharray={`${lead} 1`} />}
    {!isolate && working && <path d={`M${frame.feed.x} ${frame.feed.y}H255L264 56H290`}
      stroke="var(--mill-cable)" strokeWidth="1.6" />}
    {clip && <g data-cargo="clip" transform={at(clip)}><Clip /></g>}
    {route.factory !== 'absent' && <g stroke="currentColor" strokeWidth="1.2">
      <rect x="284" y="32" width="10" height={6 + 18 * press} fill="var(--mill-shade)" />
      <g data-punch="" transform={`translate(0 ${press * 18})`}>
        <path d="M276 38H302V44H276Z" fill="var(--mill-metal)" />
      </g>
      <path d="M280 29H298V34H280Z" fill="var(--chart-bg)" />
    </g>}
  </>;
}
