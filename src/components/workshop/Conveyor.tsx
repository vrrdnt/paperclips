import { memo, useId } from 'react';
import { clipPath, EDGE, fall, gauge, PITCH } from './clipGeometry';
import { useConveyor } from './useConveyor';

const along = (u: number, v: number, down = 0) => `translate(${u + v} ${.46 * (u - v) + down})`;
const lane = (twin: boolean, row: number) => twin ? 29 + row * 42 : 51;

function Clip({ d, size, steel }: { d: string; size: number; steel: string }) {
  // Project the wire first, then shade it in screen space. This keeps the
  // round section of the wire visible even when a clip turns edge-on.
  return <g className="finished-clip" fill="none">
    <path d={d} strokeWidth={5 * size} transform={`translate(0 ${size})`} />
    <path d={d} strokeWidth={4.2 * size} stroke="var(--metal)" />
    <path d={d} strokeWidth={2.8 * size} transform={`translate(0 ${-.8 * size})`}
      stroke={`url(#${steel})`} fill="none" />
    <path d={d} strokeWidth={.9 * size} stroke="white" opacity=".8" transform={`translate(0 ${-1.5 * size})`} />
  </g>;
}

interface LoadProps {
  clips: number;
  twin: boolean;
  incoming: boolean;
  shadow?: boolean;
  steel: string;
}

const Load = memo(function Load({ clips, twin, incoming, shadow = false, steel }: LoadProps) {
  const lanes = twin ? 2 : 1;
  const d = clipPath(twin, 0, 0, shadow);
  const size = gauge(twin);
  return <>{Array.from({ length: clips + (incoming ? lanes : 0) }, (_, index) => {
    const location = Math.floor(index / lanes) - (incoming ? 1 : 0);
    return <g key={index - (incoming ? lanes : 0)} transform={along((location + .5) * PITCH, lane(twin, index % lanes))}>
      {shadow ? <path d={d} strokeWidth={6 * size} transform="translate(1.2 1)" />
        : <Clip d={d} size={size} steel={steel} />}
    </g>;
  })}</>;
});

const Frame = memo(function Frame({ steel, mouth, surface }: { steel: string; mouth: string; surface: string }) {
  return <>
    <defs>
      <linearGradient id={steel} x2="100%" y2="50%">
        <stop stopColor="#b6c6d0" /><stop offset=".26" stopColor="white" />
        <stop offset=".54" stopColor="#bacad3" /><stop offset=".8" stopColor="#f8fcff" />
        <stop offset="1" stopColor="#afc1ce" />
      </linearGradient>
      <clipPath id={surface}><path d="M10 -4.6l114 52.44 81 -37.26 -114 -52.44Z" /></clipPath>
      <clipPath id={mouth}><path d="M-10 4.6L140 -64.4H240V104H-10Z" /></clipPath>
    </defs>
    <path d="M0 0l101 -46 114 52v20L114 72 0 20Z" fill="var(--metal)" />
    <path d="M114 52v20l101 -46V6Z" fill="var(--shade)" />
    <path d="M0 0l101 -46 114 52 -101 46Z" fill="var(--shade)" />
    <path transform="matrix(1 .46 1 -.46 0 0)" d="M0 0H114V101H0V91H114V10H0Z" fill="var(--edge)" />
    <path d="M9 15l96 44M124 58l81 -37" strokeDasharray="1 12" strokeWidth="4" />
  </>;
});

interface Props { clips: number; twin: boolean; powered: boolean; angle: number; moving: boolean }

export const Conveyor = memo(function Conveyor({ clips, twin, powered, angle, moving }: Props) {
  const id = useId();
  const steel = id + '-steel', surface = id + '-surface', mouth = id + '-mouth';
  const full = clips === (twin ? 6 : 3);
  const { offset, flights, now } = useConveyor(angle, powered, twin, full && moving);
  const load = { clips, twin, steel, incoming: offset > 2 };
  const motion = along(offset, 0);

  return <g className="conveyor" transform="translate(389 274)">
    <Frame steel={steel} surface={surface} mouth={mouth} />
    <g clipPath={`url(#${surface})`} fill="none">
      <g transform={motion}>
        <path d="M-10 12v77M9 12v77M28 12v77M47 12v77M66 12v77M85 12v77M104 12v77M123 12v77"
          transform="matrix(1 .46 1 -.46 0 0)" stroke="var(--metal)" />
        <g opacity=".72"><Load {...load} shadow /></g>
      </g>
      {twin && <path transform="matrix(1 .46 1 -.46 0 0)" d="M0 48H114v5H0Z" fill="var(--metal)" />}
    </g>
    <g className="workshop-belt" clipPath={`url(#${mouth})`}>
      <g transform={motion}><Load {...load} /></g>
    </g>
    {flights.map(({ start, speed }) => {
      const f = fall((now - start) / 1000, speed, twin);
      return <g key={start} className="workshop-drop">
        {(twin ? [0, 1] : [0]).map(i =>
          <g key={i} transform={along(EDGE + f.x, lane(twin, i), f.down)}>
            <Clip d={clipPath(twin, f.pitch, i ? -f.roll : f.roll)} size={gauge(twin)} steel={steel} />
          </g>)}
      </g>;
    })}
  </g>;
});
