import { memo } from 'react';
import { clipPath } from '../workshop/clipGeometry';
import { Drum } from '../workshop/Hardware';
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

// The bobbin has the same fixed flanges as the workshop drum. The
// core is always there. Only the radius of the winding varies.
export const Reel = memo(function Reel({ fill, turn }: { fill: number; turn: number }) {
  const r = 4 + fill * 6;
  return <g strokeWidth="1.15">
    <Drum x={0} y={6} r={12} h={2} side="var(--shade)" />
    <Drum x={0} y={-7} r={r} h={13} side={fill ? 'var(--cut)' : 'var(--metal)'} />
    {fill > 0 && <g stroke="var(--edge)" strokeWidth=".95">
      {[-5, -3, -1, 1, 3, 5].map(y => <path key={y} d={`M${-r} ${y}a${r} ${r * .46} 0 0 0 ${2 * r} 0`} />)}
    </g>}
    <Drum x={0} y={-8} r={12} h={2} />
    <g transform="translate(0 -8) scale(1 .46)">
      <g transform={`rotate(${turn})`}>
        <circle r="8" strokeWidth="4" strokeDasharray="5 7.56" strokeLinecap="butt" />
        <path d="M4 0h7" stroke="var(--accent)" strokeWidth="3" />
      </g>
    </g>
    <Drum x={0} y={-11} r={4.5} h={3} top="var(--accent)" side="var(--shade)" />
    <ellipse cy="-11" rx="1.8" ry=".8" fill="var(--cut)" />
  </g>;
});

const bent = clipPath(false);

// Reuse the raised return leg and the two cut ends at the smaller scale.
export const Clip = memo(function Clip({ pitch = 0 }: { pitch?: number }) {
  const d = pitch ? clipPath(false, pitch * Math.PI / 180) : bent;
  return <g transform="scale(.39)">
    <path d={d} strokeWidth="9" transform="translate(0 2.5)" />
    <path d={d} stroke="var(--metal)" strokeWidth="5.5" transform="translate(0 1.6)" />
    <path d={d} stroke="var(--edge)" strokeWidth="4.4" />
    <path d={d} stroke="white" strokeWidth="1.65" transform="translate(0 -1)" />
  </g>;
});
