import { memo } from 'react';
import { clipPath } from '../workshop/clipGeometry';
import { Drum } from '../workshop/Hardware';
import { orbitalRig, socket, topPose, windingRadius, yardRig } from './reel';
import type { Point } from './transfer';

export const at = (p: Point) => `translate(${p.x} ${p.y})`;

export const Ore = memo(function Ore() {
  return <g strokeWidth="1.1">
    <path d="M-10 -2 -6 -8 3 -10 10 -4 9 4 1 9 -7 6Z" fill="var(--accent)" />
    <path d="M-10 -2 -6 -8 3 -10 10 -4 1 -1Z" fill="var(--ore-glint)" />
    <path d="M1 9 1 -1 10 -4 9 4Z" fill="var(--ore-shade)" />
    <path d="M-7 6 -3 0 1 -1 3 -10M9 4l-6 -1" opacity=".65" strokeWidth=".85" />
  </g>;
});

const Plate = memo(function Plate({ orbit, turn, hub }: { orbit: boolean; turn: number; hub: number }) {
  const rig = orbit ? orbitalRig : yardRig;
  return <>
    <Drum x={0} y={0} r={rig.rim} h={rig.lip} side={hub ? 'var(--metal)' : 'var(--shade)'} />
    <g transform="scale(1 .46)">
      <g data-rotor="" transform={`rotate(${turn})`}>
        <circle r={orbit ? 10.5 : 8} strokeWidth={orbit ? 6 : 4}
          strokeDasharray={orbit ? '10 6.49' : '5 7.56'} strokeLinecap="butt" />
        <path d={orbit ? 'M6 0h9' : 'M4 0h7'} stroke="var(--accent)" strokeWidth={orbit ? 4.5 : 3} />
      </g>
    </g>
    <Drum x={0} y={-hub} r={orbit ? 5.5 : 4.5} h={hub} top="var(--accent)" side="var(--shade)" />
    <ellipse cy={-hub} rx={orbit ? 2.5 : 1.8} ry={orbit ? 1.1 : .8} fill="var(--cut)" />
  </>;
});

interface ReelProps {
  fill: number;
  turn?: number;
  orbit?: boolean;
  seated?: boolean;
  scale?: number;
}

// A carrier winds outward on a fixed spindle. At the press the same
// full reel pays out vertically. Its rotating lid settles flush and
// stays visible as the next reel's base, with the marks lined up.
export const Reel = memo(function Reel({ fill, turn, orbit = false, seated = false, scale = 1 }: ReelProps) {
  const rig = orbit ? orbitalRig : yardRig;
  const r = windingRadius(rig, seated ? 1 : fill);
  const cap = topPose(rig, seated ? fill : 1);
  const start = Math.min(rig.base, cap.y + rig.lip / 2);
  const turns = seated ? 7 * fill : 14 * fill;
  return <g strokeWidth={orbit ? 1.2 : 1.15}
    transform={scale === 1 ? undefined : `translate(0 ${socket}) scale(${scale}) translate(0 ${-socket})`}>
    <g data-reel-base="" transform={`translate(0 ${rig.base})`}>
      {seated ? <Plate orbit={orbit} turn={rig.index} hub={0} />
        : <Drum x={0} y={0} r={rig.rim} h={rig.lip} side="var(--shade)" />}
    </g>
    {start < rig.base && <Drum x={0} y={start} r={r} h={rig.base - start}
      side={fill ? 'var(--cut)' : 'var(--metal)'} />}
    {fill > 0 && <g data-coil="" stroke={orbit ? 'var(--strand)' : 'var(--edge)'} strokeWidth={orbit ? 1.45 : .95}>
      {Array.from({ length: Math.min(7, Math.ceil(turns)) }, (_, i) =>
        <path key={i} opacity={Math.min(1, turns - i)}
          d={`M${-r} ${rig.bottom - rig.pitch * i}a${r} ${r * .46} 0 0 0 ${2 * r} 0`} />)}
    </g>}
    <g data-reel-top="" transform={`translate(0 ${cap.y})`}>
      <Plate orbit={orbit} turn={turn ?? cap.turn} hub={Math.min(3, rig.base - cap.y)} />
    </g>
  </g>;
});

const bent = clipPath(false);

// Reuse the raised return leg and the two cut ends at the smaller scale.
export const Clip = memo(function Clip({ pitch = 0 }: { pitch?: number }) {
  const d = pitch ? clipPath(false, pitch * Math.PI / 180) : bent;
  return <g data-finished-clip="" transform="scale(.39)">
    <path d={d} strokeWidth="9" transform="translate(0 2.5)" />
    <path d={d} stroke="var(--metal)" strokeWidth="5.5" transform="translate(0 1.6)" />
    <path d={d} stroke="var(--edge)" strokeWidth="4.4" />
    <path d={d} stroke="white" strokeWidth="1.65" transform="translate(0 -1)" />
  </g>;
});
