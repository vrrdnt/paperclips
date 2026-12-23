import { memo } from 'react';
import type { Buyer } from './machine';

const Winding = memo(function Winding({ turns, annealed }: { turns: number; annealed: boolean }) {
  if (!turns) return null;
  const top = -12 - (turns - 1) * 4;
  return <g className="workshop-winding" fill={annealed ? 'var(--copper)' : 'var(--edge)'}>
    {Array.from({ length: turns }, (_, i) =>
      <ellipse key={i} cy={-12 - i * 4} rx="61" ry="28" strokeWidth="2.5" />)}
    {/* The top layer winds around the central drum, which becomes visible
        as wire is drawn off. */}
    {[54, 47, 40, 33, 26].map(r =>
      <ellipse key={r} cy={top} rx={r} ry={r * .46} fill="none" strokeWidth="1.6" />)}
    <path d={`M-23 ${top}V-96h46V${top}a23 11 0 0 1-46 0Z`} fill="var(--shade)" />
  </g>;
});

interface FeedProps {
  turns: number;
  angle: number;
  extrusion: number;
  lattice: boolean;
  annealed: boolean;
  quantum: boolean;
  buyer: Buyer;
}

// The WireBuyer engages the spindle from a separate post. The elbow folds
// back to its parking position when the player switches automatic buying off.
const Loader = memo(function Loader({ on, top }: { on: boolean; top: number }) {
  const x = on ? 178 : 51;
  const y = on ? top - 11 : 107;
  const hinge = on ? 102 : 77;
  const path = `M66 111L${hinge} 49L${x} ${y}`;
  return <g className="workshop-loader" data-enabled={on}>
    <path d="M48 173l32 -15 36 17 -32 15Z" fill="var(--edge)" />
    <path d="M48 173v12l36 17 32 -15v-12l-32 15Z" fill="var(--shade)" />
    <path d="M53 177v-67h24v78Z" fill="var(--metal)" />
    <path d="M77 188v-78l12 -6v78Z" fill="var(--shade)" />
    <path d="M62 131v43" stroke="var(--edge)" strokeWidth="4" />
    <path d="M46 151l11 -5 36 16 -11 6Z" fill="var(--edge)" />
    <path d="M46 151v28l36 16v-27Z" fill="var(--shade)" />
    <path d="M82 168v27l11 -6v-27Z" fill="var(--metal)" />
    <path d="M54 163l19 9" stroke={on ? 'var(--success)' : 'var(--metal)'} strokeWidth="6" />
    <path d={path} strokeWidth="19" fill="none" />
    <path d={path} stroke="var(--accent)" strokeWidth="14" fill="none" />
    <path d={path} stroke="var(--shade)" strokeWidth="3" fill="none" />
    <circle cx={hinge} cy="49" r="11" fill="var(--metal)" />
    <circle cx={hinge} cy="49" r="5" fill="var(--edge)" />
    <circle cx="66" cy="111" r="13" fill="var(--shade)" />
    <circle cx="66" cy="111" r="7" fill="var(--edge)" />
    <g transform={`translate(${x} ${y})`}>
      <path d="M-13 0v12a13 6 0 0 0 26 0V0Z" fill="var(--metal)" />
      <ellipse rx="13" ry="6" fill="var(--edge)" />
      <ellipse rx="6" ry="3" fill="var(--shade)" />
    </g>
  </g>;
});

const Reel = memo(function Reel() {
  return <>
    {[0, 60, 120, 180, 240, 300].map(a =>
      <path key={a} transform={`rotate(${a})`} d="M-14 -52Q0 -59 14 -52L8 -33Q0 -30 -8 -33Z" />)}
    <path d="M0 -56v-15" stroke="var(--accent)" strokeWidth="9" strokeLinecap="butt" />
  </>;
});

export function Feed({ turns, angle, extrusion, lattice, annealed, quantum, buyer }: FeedProps) {
  const radius = 1 + extrusion * .07;
  const height = 1 + extrusion * .05 + (lattice ? .06 : 0);
  return <>
    <g className="workshop-spool" transform={`translate(178 179) scale(${radius} ${height})`}>
      <path d="M-73 0v-9H73v9a73 34 0 0 1-146 0" fill="var(--shade)" />
      <ellipse cy="-9" rx="73" ry="34" fill="var(--metal)" />
      {!turns && <path d="M-23 -9v-87h46v87a23 11 0 0 1-46 0" fill="var(--shade)" />}
      <Winding turns={turns} annealed={annealed} />
      {lattice && <g className="workshop-lattice" fill="none" stroke="var(--metal)" strokeWidth="3">
        <path d="M-64 -82v66l27 -49v78l-27 -62m128 -33v66L37 -65v78l27 -62" />
      </g>}
      <path d="M-73 -94v-10H73v10a73 34 0 0 1-146 0" fill="var(--shade)" />
      <ellipse cy="-104" rx="73" ry="34" fill="var(--metal)" />
      <g transform="translate(0 -104) scale(1 .46)">
        <circle r="65" fill="none" stroke="var(--edge)" />
        <g className="workshop-reel" transform={`rotate(${angle})`} fill="var(--shade)">
          <Reel />
        </g>
        <circle r="23" fill="var(--accent)" />
        {annealed && <circle r="60" fill="none" stroke="var(--copper)" strokeWidth="6" />}
        {quantum && <g className="workshop-inductor" fill="none">
          <circle r="38" stroke="var(--cut)" strokeWidth="13" />
          <circle r="38" stroke="var(--success)" strokeWidth="8" strokeDasharray="12 8" />
          <circle r="72" stroke="var(--edge)" strokeWidth="4" />
        </g>}
      </g>
      <path d="M-12 -104v-15h24v15a12 6 0 0 1-24 0" fill="var(--shade)" />
      <ellipse cy="-119" rx="12" ry="6" fill="var(--edge)" />
      <path d="M-5 -117l10 -4" />
    </g>
    {buyer !== 'absent' && <Loader on={buyer === 'on'} top={179 - 119 * height} />}
  </>;
}
