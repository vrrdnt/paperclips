import { memo } from 'react';
import { Block, Drum, leftFace, lid, rightFace } from '../workshop/Hardware';
import { at, Clip, Ore, Reel } from './Cargo';
import { BIN, SPACE_PORT, type Activity, type Route, type Transfer } from './transfer';

// The satellites hold station on a horizontal transfer axis. The work
// inside each satellite uses the two inclined planes of the workshop.
const Sky = memo(function Sky({ source }: { source: boolean }) {
  return <>
    <g stroke="currentColor" strokeWidth="1" opacity=".52">
      <path d="M7 12h1m18 9h.5m90 -9v3m-1.5 -1.5h3M106 26h1m30 4h1M125 103h1m14 -20h1M216 9h1m12 9v4m-2 -2h4M253 8h1m-34 97h1M40 93h1m-32 16h1m84 -4h1m174 6h1M338 82h1m10 -49h1M322 21h1" />
      <path d="M0 117Q42 102 108 120M0 113Q48 98 123 120M262 120Q323 113 360 84M299 120Q338 111 360 94" opacity=".65" />
    </g>
    {source && <g>
      <path d="M-3 29 11 26 27 36 33 51 30 66 19 80 6 84 -3 81" fill="var(--shade)" />
      <path d="M-3 29 11 26 27 36 19 42 9 33 -3 37" fill="var(--edge)" />
      <path d="M-2 37 9 33 19 42 15 51 29 61 17 72 4 73 -2 69" fill="var(--metal)" />
      <path d="M-1 53l9 -6 7 4M8 47l-2 -7M-1 65l13 -8 10 11M17 72l2 8" />
      <path d="M19 42l9 3 5 6 -3 9 -5 -5 -8 -4Z" fill="var(--accent)" />
      <path d="M9 35l6 6M1 66l9 -7" stroke="var(--accent)" strokeWidth="2" />
    </g>}
  </>;
});

function Wings({ x, paint }: { x: number; paint: string }) {
  return <>
    <path d={`M${x - 2} 19h5v75h-5Z`} fill="var(--metal)" />
    <path d={`M${x} 29v59`} strokeWidth="1.8" stroke={paint} />
    {[18, 97].map(y => <g key={y} transform={rightFace(x, y)}>
      <path d="M-16 -6l-3 -3H13l3 3v13H-16Z" fill="var(--edge)" />
      <path d="M-19 -9l3 3V7l-3 -3Z" fill="var(--metal)" />
      <path d="M-15 -5H15V6H-15Z" fill="var(--shade)" />
      <path d="M-10 -5V6m5 -11V6M5 -5V6m5 -11V6M-15 .5H15" stroke="var(--metal)" strokeWidth=".8" />
      <path d="M-1 -6H1V7H-1Z" fill="var(--edge)" />
      <path d="M-16 5l-1 -1V-6M-16 -6H15" stroke="var(--edge)" strokeWidth="1" />
      <path d="M-17 -7h28" stroke={paint} strokeWidth="1.4" />
    </g>)}
  </>;
}

const Harvester = memo(function Harvester({ status }: { status: Activity }) {
  if (status === 'absent') return null;
  const on = status === 'working';
  const paint = on ? 'var(--accent)' : 'var(--metal)';
  return <g data-craft="harvester">
    <Wings x={72} paint={paint} />
    {/* A flared collector facing the rock, a boxed drive and an exit collar. */}
    <path d="M47 32l21 11v22l-21 8c-10 -5 -10 -35 0 -41Z" fill="var(--metal)" />
    <path d="M47 32l18 10 14 1 -25 5Z" fill="var(--edge)" />
    <path d="M47 73l20 -8V53L48 64Z" fill="var(--shade)" />
    <path d="M47 32q14 20 0 41c-12 -7 -12 -33 0 -41Z" fill="var(--shade)" />
    <ellipse cx="46" cy="52" rx="4.6" ry="15" fill="var(--cut)" stroke={paint} strokeWidth="2" />
    <Block x={58} y={41} width={23} depth={12} height={26} />
    <g transform={leftFace(58, 41)}>
      <path d="M0 0H23V6H0Z" fill={paint} />
      <path d="M5 10h13m-13 4h13m-13 4h13" strokeWidth="2.3" />
      <path d="M4 22h6" stroke="var(--edge)" strokeWidth="1.7" />
    </g>
    <g transform={lid(58, 41)}>
      <path d="M3 3H12V8H3Z" fill="var(--shade)" />
    </g>
    <g transform={rightFace(90, 59)}>
      <circle cx="-4" cy="-4" r="9" fill="var(--metal)" />
      <circle r="9" fill="var(--edge)" />
      <circle r="6" fill="var(--cut)" />
      <circle r="3" fill={paint} />
    </g>
    {on && <path d="M32 52l14 -7m-15 12 15 1" stroke={paint} strokeWidth="1.4" />}
  </g>;
});

const DrawRing = memo(function DrawRing({ status }: { status: Activity }) {
  if (status === 'absent') return null;
  const paint = status === 'working' ? 'var(--accent)' : 'var(--metal)';
  return <g data-craft="wire">
    <Wings x={167} paint={paint} />
    <g transform={rightFace(170, 56)}>
      <circle cx="-5" cy="-4.6" r="28" fill="var(--metal)" />
      <circle r="29" fill="var(--edge)" />
      <circle r="24" fill="var(--cut)" stroke="var(--shade)" strokeWidth="4" />
      <circle r="25.5" stroke={paint} strokeWidth="4.7" strokeDasharray="7 3" strokeLinecap="butt" />
      <circle r="20" fill="var(--shade)" />
      <circle r="16" fill="var(--cut)" />
      <path d="M-18 -9l5 2m-5 16 5 -2M-6 18l2 -6m-2 -30 2 6" stroke="var(--metal)" strokeWidth="3.5" />
    </g>
    <g strokeWidth="1.1">
      <Block x={163} y={21} width={5} depth={6} height={10} />
      <Block x={163} y={82} width={5} depth={6} height={11} />
      <path d="M166 25v2m0 59v3" strokeWidth="2" />
    </g>
    <Block x={144} y={47} width={21} depth={13} height={14} />
    <path d="M149 45l5 -2 3 1 -5 2Z" fill={paint} />
    <path d="M144 53l18 8" stroke="var(--cut)" strokeWidth="6" />
    <path d="M144 53l10 4" stroke={paint} strokeWidth="2" />
    {[-1, 1].map(side => <g key={side} transform={rightFace(166, 56 + side * 5.5)}>
      <circle cx="-1.6" cy="-1.6" r="5" fill="var(--metal)" />
      <circle r="5" fill="var(--edge)" />
      <circle r="2.3" fill={paint} />
    </g>)}
    <g transform={rightFace(176, 56)}>
      <circle r="7" fill="var(--metal)" />
      <circle r="4.5" fill="var(--cut)" />
      <path d="M0 -3V3" stroke={paint} strokeWidth="1.6" />
    </g>
  </g>;
});

// The cutaway shows both dies. The exit collar sits behind the clip
// as it clears the station and drifts along the transfer axis.
const Foundry = memo(function Foundry({ status }: { status: Activity }) {
  if (status === 'absent') return null;
  const working = status === 'working';
  const paint = working ? 'var(--accent)' : 'var(--metal)';
  return <>
    <g transform={rightFace(291, 56)}>
      <circle cx="-10" cy="-9.2" r="31" fill="var(--metal)" />
      <circle cx="-7" cy="-6.44" r="33" fill="var(--metal)" />
      <path d="M-32 -24l10 9m-14 -2 10 9m-13 -1 10 9M0 -39l8 8m0 -7 7 6" strokeWidth="2" />
      <circle r="33" fill="var(--edge)" />
      <circle r="30" fill="var(--shade)" />
      <circle r="25" fill="var(--cut)" />
      <circle cx="-4" cy="-3" r="19" fill="var(--shade)" />
      <circle cx="-4" cy="-3" r="16" fill="var(--cut)" />
      <circle r="28" stroke={paint} strokeWidth="3.4" strokeLinecap="butt" strokeDasharray="17 5" />
      <path d="M-12 -22l5 6H7l5 -6M-12 22l5 -6H7l5 6" fill="var(--metal)" />
    </g>
    <path d="M278 40v19l6 3m13 -26v23l6 2" stroke="var(--metal)" strokeWidth="3" />
    <Block x={268} y={60} width={22} depth={19} height={6} />
    <path d="M281 61l8 3.68 10 -4.6" strokeWidth="2.5" />
    <path d="M291 72l16 -7.36" stroke={paint} strokeWidth="2" />
    <Block x={267} y={53} width={8} depth={10} height={11} />
    <path d="M270 58l4 2" strokeWidth="3" />
    <g transform={rightFace(299, 24)}>
      <path d="M-12 -5H11V5H-12Z" fill="var(--metal)" />
      <path d="M-8 0H7" strokeWidth="5" />
      <path d="M-7 0h6m4 0h3" stroke={working ? 'var(--success)' : 'var(--metal)'} strokeWidth="2.7" />
    </g>
    <g transform={rightFace(314, 58)}>
      <circle cx="-4" cy="-3.7" r="13" fill="var(--metal)" />
      <circle r="13" fill="var(--edge)" />
      <circle r="10" fill="var(--cut)" />
      <path d="M-2 -8h4m-4 16h4" stroke={paint} strokeWidth="2.6" />
    </g>
  </>;
});

const Track = memo(function Track({ wire }: { wire: boolean }) {
  return <>
    <path d="M98 56h38m74 0h50m67 0h28" stroke="currentColor" opacity=".55" strokeDasharray="2 5" />
    {[39, 69].map(y => <g key={y} transform={`translate(0 ${y})`}>
      <path d="M194 0H266V4H194Z" fill="var(--metal)" />
      <path d="M196 1H265" stroke="var(--edge)" />
      <path d="M208 -1v6m4 -6v6m25 -6v6m4 -6v6" strokeWidth="2" />
    </g>)}
    {wire && <g data-reserve="wire">
      <path d="M221 73v9l11 5 4 -2v-12Z" fill="var(--metal)" />
      <Block x={212} y={96} width={17} depth={17} height={4} />
      <g transform="translate(229 89) scale(.8)"><Reel fill={1} turn={0} /></g>
    </g>}
  </>;
});

export function OrbitalMill({ route, frame, isolate, winding }: {
  route: Route; frame: Transfer; isolate: boolean; winding: boolean;
}) {
  const { size, ore, t, lead, clip, wind, load, fill, press, docked } = frame;
  const working = route.factory === 'working';
  // Spent bobbins pass behind the press casing. A still-full bobbin
  // moves down to the rack if the press is offline or unbuilt.
  const { eject } = frame;
  const carrier = working
    ? { x: SPACE_PORT.x + 30 * eject, y: SPACE_PORT.y }
    : { x: SPACE_PORT.x - 16 * eject, y: SPACE_PORT.y + 33 * eject };
  return <>
    <Sky source={route.source} />
    {!isolate && <Track wire={route.wire} />}
    {route.matter && <g data-reserve="matter" transform={at(BIN)}>
      <g transform={rightFace(0, 0)}>
        <circle r="14" fill="var(--metal)" />
        <circle r="11" fill="var(--cut)" />
      </g>
      <Ore />
    </g>}
    <DrawRing status={route.winder} />
    {!winding && route.harvester === 'working' && <path stroke="var(--accent)" strokeWidth="1.4"
      d={route.winder === 'working' ? 'M95 58l10 -2h42' : 'M95 58l10 -2h10v22'} />}
    {size > 0 && <g data-cargo="matter" transform={`${at(ore)} scale(${size})`}><Ore /></g>}
    {!winding && <Harvester status={route.harvester} />}
    {!isolate && docked && <g data-docked="" transform={at(carrier)}>
      <Reel fill={fill} turn={working ? t * .75 : 0} />
    </g>}
    {!isolate && <Foundry status={route.factory} />}
    {frame.carrying && <g data-cargo="wire" transform={at(load)} opacity={frame.core}>
      <Reel fill={wind} turn={wind * 180} />
    </g>}
    {route.winder === 'working' && t >= 209 && t <= 280 &&
      <path d="M158 56H175L195 58" stroke="var(--edge)" strokeWidth="1.8" />}
    {lead > 0 && <path d="M196 59H247L268 57" stroke="var(--edge)" strokeWidth="1.6"
      pathLength="1" strokeDasharray={`${lead} 1`} />}
    {!isolate && working && <path d={`M${frame.feed.x} ${frame.feed.y + 12}L268 57`}
      stroke="var(--edge)" strokeWidth="1.6" />}
    {clip && <g data-cargo="clip" transform={at(clip)}><Clip /></g>}
    {!isolate && route.factory !== 'absent' && <g strokeWidth="1.2">
      <Drum x={289} y={29} r={5} h={8 + 18 * press} />
      <path d={`M287 32v${6 + 18 * press}`} stroke="var(--edge)" strokeWidth="2.3" />
      <g data-punch="" transform={`translate(0 ${press * 18})`}>
        <Block x={275} y={37} width={11} depth={17} height={4} />
        <path d="M287 44l14 -6.44" stroke="var(--accent)" strokeWidth="1.8" />
      </g>
    </g>}
  </>;
}
