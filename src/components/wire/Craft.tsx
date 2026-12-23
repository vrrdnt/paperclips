import { memo } from 'react';
import { at, Ore, Reel } from './Cargo';
import type { Point, Route, Transfer } from './transfer';

// Two fixed hover frames. The copper ribs are intake guards, the smaller
// plate is a wire die. Only the load-bearing parts move.
const Hull = memo(function Hull({ body, wire, running }: {
  body: Point; wire: boolean; running: boolean;
}) {
  const paint = running ? 'var(--accent)' : 'currentColor';
  return <g data-frame={wire ? 'winder' : 'collector'} transform={at(body)} stroke="currentColor" strokeWidth="1.3">
    <path d="M-32 -4 -17 1H17L32 -4V0L17 5H-17L-32 0Z" fill="var(--mill-shade)" />
    {[-1, 1].map(dir => <g key={dir} transform={`scale(${dir} 1)`}>
      <path d="M31 -11v4M20 -11h22" />
      <path d="M28 -12h6" strokeWidth="2.4" />
      <path d="M22 -7h18l-3 7H25Z" fill="var(--chart-bg)" />
      <path d="M24 -4h14" stroke={paint} />
      <path d="M29 1h4" strokeWidth="2" />
    </g>)}
    <path d="M-12 -7v-3H9l4 3M-9 8v4H9V8" fill="var(--mill-shade)" />
    <path d="M-19 -4 -14 -7H15L19 -3V5L15 8H-15L-19 4Z" fill="var(--chart-bg)" />
    <path d="M-14 -4H14" stroke={paint} strokeWidth="1.8" />
    {wire ? <>
      <path d="M-13 0H1m-14 4H1M6 -1h7V5H6Z" />
      <path d="M8 2h3" stroke={paint} />
    </> : <>
      <path d="M-14 5l3 -6m2 6 3 -6m2 6 3 -6" stroke={paint} strokeWidth="2" />
      <path d="M4 -1h9v6H4Z" fill="var(--mill-shade)" />
      <path d="M6 2h5" />
    </>}
  </g>;
});

// Both tool heads meet on one load. A telescoping member and a ram
// pivot beneath the chassis so the airframe can hold its position.
function Arm({ base, tip, reverse = false, open = false, tilt = 0 }: {
  base: Point; tip: Point; reverse?: boolean; open?: boolean; tilt?: number;
}) {
  const elbow = {
    x: base.x + (tip.x - base.x) * .34 + (reverse ? -5 : -9) - 5 * tilt,
    y: base.y + (tip.y - base.y) * .54 - 3,
  };
  const upper = `M${base.x} ${base.y}L${elbow.x} ${elbow.y}`;
  const lower = `M${elbow.x} ${elbow.y}L${tip.x} ${tip.y}`;
  return <g stroke="currentColor">
    <path d={upper} strokeWidth="5.2" />
    <path d={upper} stroke="var(--mill-ink)" strokeWidth="2.6" />
    <path d={lower} strokeWidth="2.4" />
    <path d={lower} strokeWidth="4" pathLength="10" strokeDasharray="4 6" />
    <circle cx={elbow.x} cy={elbow.y} r="3.2" fill="var(--chart-bg)" strokeWidth="1.4" />
    <g transform={`${at(tip)} rotate(${-90 * tilt}) scale(${reverse ? -1 : 1} ${open ? 1.25 : 1})`}>
      <path d="M5 -7 -2 -5V5L5 7" stroke="var(--mill-ink)" strokeWidth="4" />
      <path d="M5 -7 -2 -5V5L5 7" strokeWidth="2" />
      <path d="M-4 -2H0V2H-4Z" fill="var(--mill-shade)" strokeWidth="1.1" />
    </g>
  </g>;
}

// The rollers keep their position even between deliveries. Only the wire
// and the index marks move while the die draws a strand.
function Rollers({ frame, drawing }: { frame: Transfer; drawing: boolean }) {
  const { wind, ore, size, winder: body } = frame;
  return <g transform={at(body)} stroke="currentColor" strokeWidth="1.1">
    <path d="M-15 7h11v27h-11Z" fill="var(--chart-bg)" />
    {drawing && <>
      {size > 0 && <path d={`M${ore.x - body.x + size * 6} ${ore.y - body.y}L-10 26`} stroke="var(--accent)" strokeWidth="2.2" />}
      <path d={`M-10 26q7 0 12 ${5 - 6 * wind}h9`} stroke="var(--mill-cable)" strokeWidth="1.7" />
    </>}
    {[-1, 1].map(side => <g key={side} transform={`translate(-10 ${26 + side * 5}) rotate(${wind * side * 180})`}>
      <circle r="4.2" fill="var(--mill-shade)" />
      <path d="M-2 0H2" strokeWidth="1.6" />
    </g>)}
  </g>;
}

function Hoist({ fork }: { fork: Point | null }) {
  // One fixed rail above the dock, with a travelling carriage and fork.
  const x = fork?.x ?? 186;
  const y = fork?.y ?? 58;
  return <g stroke="currentColor" strokeWidth="1.2">
    <path d="M180 34h54v4h-54Z" fill="var(--mill-shade)" />
    <path d="M190 34l10 -5h17l14 5M234 33v7" />
    <g transform={`translate(${x} 0)`}>
      <path d="M-6 36H6v5H-6Z" fill="var(--chart-bg)" />
      <path d={`M0 41V${y - 13}`} strokeWidth="2.4" />
      <path d={`M-10 ${y - 9}l4 -4H6l4 4`} strokeWidth="2" />
    </g>
  </g>;
}

export function Craft({ route, frame, isolate }: { route: Route; frame: Transfer; isolate: boolean }) {
  const { t, harvester: h, winder: w, ore, size, load, wind } = frame;
  const working = route.winder === 'working';
  return <>
    {size > 0 && <g data-cargo="matter" transform={`${at(ore)} scale(${size})`}><Ore /></g>}
    {!isolate && route.harvester !== 'absent' && <g data-craft="harvester">
      <Arm base={{ x: h.x, y: h.y + 9 }} tip={frame.leftGrip} open={route.harvester !== 'working' || t < 34 || t > 173} />
      <Hull body={h} wire={false} running={route.harvester === 'working'} />
    </g>}
    {route.winder !== 'absent' && <g data-craft="wire">
      {frame.carrying && <g data-cargo="wire" transform={at(load)} opacity={frame.core}>
        <Reel fill={wind} turn={wind * 180} />
      </g>}
      <Hoist fork={frame.fork} />
      <Rollers frame={frame} drawing={working && t >= 208 && t <= 281} />
      <Arm base={{ x: w.x - 12, y: w.y + 7 }} tip={frame.rightGrip} reverse tilt={frame.tilt}
        open={!working || t < 147 || t > 246} />
      <Hull body={w} wire running={working} />
    </g>}
  </>;
}
