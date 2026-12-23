import { memo } from 'react';

// Left-hand face of the press. The crank and electric motor share the same
// flywheel spindle. The motor extends away from the operator along the roof.
const face = 'matrix(1 .46 0 1 273 133)';

function HandCrank({ angle }: { angle: number }) {
  const a = (angle - 54) * Math.PI / 180;
  const x = 49 + Math.sin(a) * 29;
  const y = 94 - Math.cos(a) * 29;
  return <g className="workshop-crank" transform={face}>
    <path d={`M49 94L${x} ${y}`} strokeWidth="12" />
    <path d={`M49 94L${x} ${y}`} strokeWidth="8" stroke="var(--edge)" />
    <circle cx="49" cy="94" r="5" fill="var(--metal)" />
    <g transform={`translate(${x} ${y})`}>
      <path d="M4 4l-18 17 -8 -8L-4 -4a5.7 5.7 0 0 1 8 8Z" fill="var(--accent)" />
      <circle cx="-18" cy="17" r="6" fill="var(--metal)" />
      <circle cx="-18" cy="17" r="2" fill="var(--cut)" />
    </g>
  </g>;
}

const Motor = memo(function Motor({ count, stage }: { count: number; stage: number }) {
  // A finned cylinder, a junction box and the rear cooling cage.
  const banks = Math.min(6, 1 + Math.floor(Math.log2(count)));
  return <g className="workshop-motor" transform={face}>
    <path d="M25 -7H74V0H25Z" fill="var(--shade)" />
    <path d="M25 -7l24 -22h47L74 -7Z" fill="var(--metal)" />
    {stage >= 2 && <g className="workshop-cooling">
      <path d="M97 -102l19 -17a25 25 0 0 1 35 36l-20 18Z" fill="var(--accent)" />
      <path d="M125 -111q17 5 18 21m-25 -14q17 5 18 21" fill="none" strokeWidth="4" />
    </g>}
    <path d="M33 -42l70 -64a24 24 0 0 1 33 35L65 -6Z" fill="var(--metal)" />
    <path d="M49 -25l70 -65 17 19L65 -6Z" fill="var(--shade)" stroke="none" />
    <path d="M45 -44l59 -54" stroke="var(--edge)" strokeWidth="4" />
    {Array.from({ length: banks }, (_, i) =>
      <path key={i} transform={`translate(${i * 8} ${-i * 7.36})`} d="M48 -55a25 25 0 0 1 33 35" strokeWidth="3" fill="none" />)}
    <path d="M69 -78l24 -22 17 5 -24 22Z" fill="var(--edge)" />
    <path d="M86 -73l24 -22v10L86 -63Z" fill="var(--metal)" />
    <path d="M69 -78l17 5v10l-17 -5Z" fill="var(--shade)" />
    <circle cx="49" cy="-24" r="24" fill="var(--edge)" />
    <circle cx="49" cy="-24" r="19" fill="var(--shade)" />
    <path d="M29 -24h1m38 0h1M49 -45v1" strokeWidth="4" />
  </g>;
});

const Transmission = memo(function Transmission({ stage }: { stage: number }) {
  return <g className="workshop-transmission" transform={face}>
    <path d="M35 -24a14 14 0 0 1 28 0L79 91a30 30 0 1 1 -60 0Z" fill="none" strokeWidth="9" />
    <path d="M35 -24a14 14 0 0 1 28 0L79 91a30 30 0 1 1 -60 0Z" fill="none" stroke="var(--shade)" strokeWidth="4" />
    {stage >= 1 && <g className="workshop-tensioner">
      <path d="M6 36h27l32 19h22v13H62L30 49H6Z" fill="var(--edge)" />
      <circle cx="29" cy="44" r="12" fill="var(--accent)" />
      <circle cx="29" cy="44" r="5" fill="var(--metal)" />
      <circle cx="74" cy="61" r="10" fill="var(--accent)" />
      <circle cx="74" cy="61" r="4" fill="var(--metal)" />
      <path d="M12 41v3m70 16h1" strokeWidth="3" />
    </g>}
    {stage >= 3 && <path className="workshop-guard" d="M9 56l9 -47h7L19 49h60L73 9h7l9 47v18H9Z" fill="var(--accent)" />}
  </g>;
});

function Pulley({ angle, toothed }: { angle: number; toothed: boolean }) {
  return <g transform={face}>
    <g transform={`translate(49 -24) rotate(${angle * 2})`}>
      <circle r="11" fill="var(--accent)" />
      <path d="M0 -10V6M-8 0H8" strokeWidth="4" />
      <circle r="5" fill="var(--edge)" />
    </g>
    <g transform={`translate(49 94) rotate(${angle})`}>
      <circle r="24" fill="var(--metal)" />
      <circle r="19" fill="var(--cut)" />
      {toothed && <circle r="23" stroke="var(--accent)" fill="none" strokeWidth="4" strokeDasharray="4 4" />}
      <path d="M-19 0h38M-9 -16l18 32m0 -32 -18 32" stroke="var(--edge)" strokeWidth="6" />
      <circle r="9" fill="var(--shade)" />
      <path d="M-3 -4h6l3 4 -3 4h-6l-3 -4Z" fill="var(--accent)" />
    </g>
  </g>;
}

export function Drive({ count, stage, angle }: { count: number; stage: number; angle: number }) {
  // The hand lever takes a quarter turn per clip. The larger supply reel
  // advances much less with each stroke.
  if (count === 0) return <HandCrank angle={angle * 9} />;
  return <>
    <Motor count={count} stage={stage} />
    <Transmission stage={stage} />
    <Pulley angle={angle} toothed={stage >= 1} />
  </>;
}
