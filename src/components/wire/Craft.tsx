import { memo } from 'react';
import { at, Ore, Reel } from './Cargo';
import type { Point, Route, Transfer } from './transfer';

const Hull = memo(function Hull({ wire, running, orbit }: {
  wire: boolean; running: boolean; orbit: boolean;
}) {
  const paint = !running ? 'var(--mill-metal)' : wire ? 'var(--mill-light)' : 'var(--accent)';
  return <g>
    <path d="M-28 -5 -11 0H11L28 -5" strokeWidth="6" />
    <path d="M-28 -5 -11 0H11L28 -5" strokeWidth="3" stroke="var(--mill-metal)" />
    {[-1, 1].map(dir => <g key={dir} transform={`scale(${dir} 1)`}>
      {orbit ? <g>
        <path d="M18 -13H36V4H18Z" fill="var(--mill-shade)" stroke="currentColor" />
        <path d="M24 -13V4M30 -13V4M18 -5H36" stroke="currentColor" strokeWidth="1" />
      </g> : <>
        <path d="M21 -9h10v7l-3 3h-4l-3 -3Z" fill="var(--mill-metal)" />
        <path d="M21 -7h10" stroke={paint} strokeWidth="2" />
        <path d="M26 -9v-4" stroke="var(--mill-cable)" strokeWidth="2" />
      </>}
    </g>)}
    <path d="M-24 -3l15 5m33 -5L9 2" stroke="var(--mill-metal)" strokeWidth="3" />
    {orbit ? <path d="M0 -7v-6m-7 -5q7 11 14 0" stroke="currentColor" strokeWidth="2.2" /> :
      <path d="M-5 -7l3 -5h8l3 5" fill={paint} />}
    <path d="M-13 -8H12l5 6 -2 9 -6 5H-9l-7 -6 -1 -9Z" fill="var(--mill-shade)" />
    <path d="M-13 -8H12l5 6 -3 6H-14l-3 -7Z" fill={paint} />
    <path d="M-12 -7H11" stroke="var(--mill-light)" opacity=".75" />
    <path d="M-9 7H7" stroke="var(--mill-metal)" />
    {wire ? <>
      <path d="M-13 -3H2v6h-15Z" fill="var(--mill-ink)" />
      <path d="M-10 0h8" stroke={running ? 'var(--success)' : 'var(--mill-metal)'} strokeWidth="2" />
      <circle cx="7" r="7.8" fill="var(--mill-metal)" />
      <circle cx="7" r="4.5" fill="var(--mill-light)" />
      <circle cx="7" r="1.7" fill="var(--mill-ink)" />
    </> : <>
      <rect x="-9" y="-5" width="21" height="8" rx="4" fill="var(--mill-ink)" />
      <path d="M-4 -1h4m5 0h3" stroke={running ? 'var(--mill-light)' : 'var(--mill-metal)'} strokeWidth="2.6" />
      <path d="M-12 4l-6 6h-5M12 4l6 6h5" stroke="var(--mill-metal)" strokeWidth="2" />
    </>}
  </g>;
});

function Aircraft({ body, t, wire, running, orbit }: {
  body: Point; t: number; wire: boolean; running: boolean; orbit: boolean;
}) {
  // A foreshortened rotor changes span without a bright on/off flash.
  const span = running ? 10 + 2.6 * Math.cos(t * Math.PI / 14) : 12;
  return <g transform={at(body)}>
    <Hull wire={wire} running={running} orbit={orbit} />
    {!orbit && <g stroke={running ? 'var(--mill-cable)' : 'currentColor'}>
      <path d={`M${-26 - span} -13h${span * 2}M${26 - span} -13h${span * 2}`} strokeWidth="2.5" />
      {running && <path d="M-35 -16h17m34 0h19" strokeWidth=".85" opacity=".65" />}
    </g>}
  </g>;
}

// Both wrists use the same ore coordinates. The receiving jaw faces left.
function Arm({ base, tip, reverse = false, open = false, tilt = 0 }: {
  base: Point; tip: Point; reverse?: boolean; open?: boolean; tilt?: number;
}) {
  const elbow = {
    x: base.x + (tip.x - base.x) * .28 + (reverse ? 4 : -4) - 8 * tilt,
    y: base.y + 11 - 7 * tilt,
  };
  const path = `M${base.x} ${base.y}L${elbow.x} ${elbow.y} ${tip.x} ${tip.y}`;
  return <g>
    <path d={path} strokeWidth="6" />
    <path d={path} stroke="var(--mill-metal)" strokeWidth="4.2" />
    {tilt > 0 && <path d={path} stroke="var(--mill-light)" strokeWidth="3" />}
    <path d={`M${elbow.x} ${elbow.y}L${tip.x} ${tip.y}`} stroke="var(--mill-light)" strokeWidth="1.5" />
    <path d={`M${base.x} ${base.y}L${elbow.x} ${elbow.y}`} stroke="var(--mill-metal)" strokeWidth="5" />
    <circle cx={elbow.x} cy={elbow.y} r="3.1" fill="var(--mill-shade)" stroke="var(--mill-light)" />
    <g transform={`${at(tip)} rotate(${-90 * tilt}) scale(${reverse ? -1 : 1} ${open ? 1.2 : 1})`}>
      <path d="M5 -7 -1 -5V5L5 7" strokeWidth="4.5" />
      <path d="M-5 0H-1M5 -7 -1 -5V5L5 7" stroke="var(--mill-light)" strokeWidth="2.8" />
      <circle r="1.7" fill="var(--mill-metal)" strokeWidth=".65" />
    </g>
  </g>;
}

function Rollers({ body, frame }: { body: Point; frame: Transfer }) {
  const { wind, ore, size } = frame;
  return <g transform={at(body)}>
    <path d="M-15 7h11v27h-11Z" fill="var(--mill-shade)" />
    {size > 0 && <path d={`M${ore.x - body.x + size * 6} ${ore.y - body.y}L-10 26`} stroke="var(--accent)" strokeWidth="2.4" />}
    <path d={`M-10 26q7 0 12 ${5 - 6 * wind}h9`} stroke="var(--mill-cable)" strokeWidth="2" />
    {[-1, 1].map(side => <g key={side} transform={`translate(-10 ${26 + side * 5}) rotate(${wind * side * 320})`}>
      <circle r="4.2" fill="var(--mill-light)" />
      <path d="M-2 0H2" strokeWidth="1.8" />
    </g>)}
  </g>;
}

export function Craft({ route, frame, isolate }: { route: Route; frame: Transfer; isolate: boolean }) {
  const { t, harvester: h, winder: w, ore, size, load, wind } = frame;
  const working = route.winder === 'working';
  const drawing = working && t >= 208 && t <= 281;
  return <>
    {size > 0 && <g data-cargo="matter" transform={`${at(ore)} scale(${size})`}><Ore /></g>}
    {!isolate && route.harvester !== 'absent' && <g data-craft="harvester">
      <Arm base={{ x: h.x + 6, y: h.y + 8 }} tip={frame.leftGrip} open={route.harvester !== 'working' || t < 34 || t > 173} />
      <Aircraft body={h} t={t} wire={false} running={route.harvester === 'working'} orbit={route.orbit} />
    </g>}
    {route.winder !== 'absent' && <g data-craft="wire">
      {frame.carrying && <g data-cargo="wire" transform={at(load)}>
        <Reel fill={wind} turn={wind * 450} />
      </g>}
      {frame.fork && <g>
        <path d={`M${w.x + 12} ${w.y + 6}V${frame.fork.y - 13}`} stroke="var(--mill-metal)" strokeWidth="3" />
        <path transform={at(frame.fork)} d="M-9 -11 -6 -14H6l4 4" stroke="var(--mill-metal)" strokeWidth="2.5" />
      </g>}
      {drawing && <Rollers body={w} frame={frame} />}
      <Arm base={{ x: w.x - 12, y: w.y + 7 }} tip={frame.rightGrip} reverse tilt={frame.tilt}
        open={!working || t < 147 || t > 246} />
      <Aircraft body={w} t={t} wire running={working} orbit={route.orbit} />
    </g>}
  </>;
}
