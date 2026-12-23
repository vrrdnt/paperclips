import { memo } from 'react';
import type { Point } from './transfer';

export const at = (p: Point) => `translate(${p.x} ${p.y})`;

export const Ore = memo(function Ore() {
  return <g strokeWidth="1.4">
    <path d="M-10 -2 -5 -9 4 -10 10 -4 9 4 1 9 -7 6Z" fill="var(--accent)" />
    <path d="M-10 -2 -5 -9 4 -10 1 -4 -5 0Z" fill="var(--ore-glint)" stroke="none" />
    <path d="M1 9 -5 0 1 -4 9 4Z" fill="var(--ore-shade)" stroke="none" />
    <path d="m-7 6 2 -6 6 -4 3 -6M1 -4l9 0M1 9l2 -6 6 1" opacity=".62" strokeWidth="1" />
  </g>;
});

// The flanges stay the same size while the winding builds up on the core.
export function Reel({ fill, turn }: { fill: number; turn: number }) {
  const radius = 3 + fill * 6;
  return <g strokeWidth="1.4">
    <ellipse cx="-10" rx="4" ry="12" fill="var(--mill-metal)" />
    <ellipse cx="-8" rx="4" ry="12" fill="var(--mill-shade)" />
    <rect x="-9" y={-radius} width="20" height={radius * 2} fill="var(--mill-metal)" />
    {fill > 0 && <g stroke="var(--mill-light)" strokeWidth="1.7">
      {[-8, -5, -2, 1, 4, 7].map(x =>
        <path key={x} d={`M${x} ${-radius}q-3 ${radius} 0 ${2 * radius}`} />)}
    </g>}
    <ellipse cx="9" rx="5.5" ry="12" fill="var(--mill-light)" />
    <ellipse cx="10.5" rx="4" ry="9" fill="var(--mill-shade)" />
    <g transform="translate(10.5 0) scale(.45 1)">
      <path transform={`rotate(${turn})`} d="M0 -7V7M-7 0H7" stroke="var(--mill-metal)" strokeWidth="2.5" />
      <circle r="3.5" fill="var(--mill-light)" />
    </g>
  </g>;
}

const clip = 'M-7 5H8a5 5 0 0 0 0 -10H-9a3.6 3.6 0 0 0 0 7.2H7a2.1 2.1 0 0 0 0 -4.2H-6';

export const Clip = memo(function Clip() {
  return <>
    <path d={clip} stroke="var(--mill-ink)" strokeWidth="3.6" transform="translate(0 1)" />
    <path d={clip} stroke="var(--success)" strokeWidth="2" />
    <path d="M-9 -5H7M-6 2h10" stroke="var(--mill-light)" strokeWidth=".85" />
  </>;
});
