import { memo } from 'react';

// The drawing uses the same two slopes throughout (±0.46). Keep the stock
// and the output separate from the press so a click only redraws moving parts.
const Roller = memo(function Roller({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`}>
    <path d="M-21 0v-66h42V0a21 10 0 0 1-42 0" fill="var(--metal)" />
    <path d="M-15 -64V5M-10 -64V7M10 -64V7" stroke="var(--edge)" />
    <path d="M-21 -42a21 10 0 0 0 42 0v13a21 10 0 0 1-42 0Z" fill="var(--cut)" />
    <ellipse cy="-66" rx="21" ry="10" fill="var(--edge)" />
    <ellipse cy="-66" rx="12" ry="5.5" fill="var(--metal)" />
    <ellipse cy="-66" rx="4" ry="2" fill="var(--cut)" />
  </g>;
});

function Coil({ turns, rotation }: { turns: number; rotation: number }) {
  return <g transform="translate(178 179)">
    <path d="M-73 0v-9H73v9a73 34 0 0 1-146 0" fill="var(--shade)" />
    <ellipse cy="-9" rx="73" ry="34" fill="var(--metal)" />
    <path d="M-23 -9v-87h46v87a23 11 0 0 1-46 0" fill="var(--shade)" />
    {Array.from({ length: turns }, (_, i) =>
      <ellipse key={i} cy={-12 - i * 4} rx="61" ry="28" fill="var(--edge)" strokeWidth="2.5" />)}
    <path d="M-73 -94v-10H73v10a73 34 0 0 1-146 0" fill="var(--shade)" />
    <ellipse cy="-104" rx="73" ry="34" fill="var(--metal)" />
    <g transform="translate(0 -104) scale(1 .46)">
      <circle r="65" fill="none" stroke="var(--edge)" />
      <g className="workshop-reel" transform={`rotate(${rotation})`} fill="var(--shade)">
        {[0, 60, 120, 180, 240, 300].map(angle =>
          <path key={angle} transform={`rotate(${angle})`} d="M-14 -52Q0 -59 14 -52L8 -33Q0 -30 -8 -33Z" />)}
        <path d="M0 -56v-15" stroke="var(--accent)" strokeWidth="9" strokeLinecap="butt" />
      </g>
      <circle r="23" fill="var(--accent)" />
    </g>
    <path d="M-12 -104v-15h24v15a12 6 0 0 1-24 0" fill="var(--shade)" />
    <ellipse cy="-119" rx="12" ry="6" fill="var(--edge)" />
    <path d="M-5 -117l10 -4" />
  </g>;
}

const Press = memo(function Press() {
  return <>
    {/* Cast body, flywheel cover, removable safety hood. */}
    <path d="M273 273V133l98 45v140Z" fill="var(--metal)" />
    <path d="M371 318V178l137 -63v140Z" fill="var(--shade)" />
    <path d="M273 133l137 -63 98 45 -137 63Z" fill="var(--edge)" />
    <path d="M273 133l98 45 137 -63v50l-137 63 -98 -45Z" fill="var(--accent)" />
    <path d="M371 178v50l137 -63v-50Z" fill="var(--cut)" opacity=".32" />
    <path d="M274 134l97 45 135 -62" fill="none" stroke="white" opacity=".64" />
    <g transform="matrix(1 .46 1 -.46 307 132)" fill="var(--cut)">
      {Array.from({ length: 8 }, (_, i) => <rect x={i * 8} key={i} width="3" height="73" rx="1" />)}
    </g>
    <g transform="matrix(1 .46 0 1 273 133)">
      <path d="M14 12h44v24H14Z" fill="var(--cut)" />
      <g stroke="var(--accent)" strokeWidth="3">
        <path d="M20 30l5 -12m4 12 5 -12m4 12 5 -12m4 12 5 -12" />
      </g>
      <circle cx="81" cy="24" r="6" fill="var(--cut)" />
      <path d="M9 56h80v75H9Z" fill="var(--shade)" />
      <circle cx="49" cy="94" r="30" fill="var(--metal)" />
      <circle cx="49" cy="94" r="22" fill="var(--cut)" />
      <circle cx="49" cy="94" r="11" fill="var(--edge)" />
      <path d="M46 90h6l3 4 -3 4h-6l-3 -4Z" fill="var(--shade)" />
      <path d="M16 64h1m65 0h1m-67 60h1m65 0h1" stroke="var(--edge)" strokeWidth="3" />
    </g>
    <g transform="matrix(1 -.46 0 1 371 178)">
      <path d="M18 60h101v63H18Z" fill="var(--metal)" />
      <path d="M26 69h85v46H26Z" fill="var(--cut)" />
      {Array.from({ length: 10 }, (_, i) =>
        <path key={i} d={`M${17 + i * 6} 14v22`} strokeWidth="3" />)}
      <path d="M88 16h31v18H88Z" fill="var(--cut)" />
      <circle cx="97" cy="25" r="3" fill="var(--success)" stroke="none" />
      <circle cx="110" cy="25" r="3" fill="var(--accent)" stroke="none" />
    </g>
  </>;
});

function Conveyor({ clips }: { clips: number }) {
  return <g transform="translate(389 274)">
    <path d="M0 0l101 -46 114 52v20L114 72 0 20Z" fill="var(--metal)" />
    <path d="M114 52v20l101 -46V6Z" fill="var(--shade)" />
    <path d="M0 0l101 -46 114 52 -101 46Z" fill="var(--shade)" />
    <g className="workshop-belt" transform="matrix(1 .46 1 -.46 0 0)">
      <path d="M0 0H114V101H0V91H114V10H0Z" fill="var(--edge)" />
      {Array.from({ length: 6 }, (_, i) =>
        <path key={i} d={`M${9 + i * 18} 12v77`} stroke="var(--metal)" />)}
      {[0, 1, 2].map(i => clips > i && <path key={i}
        transform={`translate(${9 + i * 34} 23)`}
        d="M0 20V48a12 12 0 0 0 24 0V9a9 9 0 0 0-18 0v37a6 6 0 0 0 12 0V17"
        fill="none" stroke="var(--edge)" strokeWidth="3" />)}
    </g>
    <path d="M9 15l96 44M124 58l81 -37" strokeDasharray="1 12" strokeWidth="4" />
  </g>;
}

interface WorkshopProps { clips: number; wire: number; supply: number }

export const Workshop = memo(function Workshop({ clips, wire, supply }: WorkshopProps) {
  const turns = Math.ceil(20 * Math.min(1, wire / Math.max(1, supply)));
  return <div className="workshop" aria-hidden="true">
    <svg viewBox="0 0 640 405" stroke="var(--cut)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      {/* Feet, bed and mounting bolts. */}
      <path d="M18 235l203 -94 394 182 -204 78Z" fill="var(--cut)" stroke="none" opacity=".45" />
      <path fill="var(--shade)" d="M74 203v29l28 13 24 -11v-28Zm296 135v35l26 12 28 -13v-34Zm139 -50v31l26 12 24 -11v-32Z" />
      <path fill="var(--metal)" d="M50 178v27l346 159 170 -78v-27Z" />
      <path fill="var(--shade)" d="M396 337v27l170 -78v-27Z" />
      <path fill="var(--edge)" d="M50 178l170 -78 346 159 -170 78Z" />
      <path d="M58 189l329 151M58 197l329 151" strokeWidth="1.5" />
      <ellipse cx="81" cy="178" rx="6" ry="3" fill="var(--metal)" />
      <ellipse cx="396" cy="327" rx="6" ry="3" fill="var(--metal)" />
      <Coil turns={turns} rotation={(Math.floor(clips) % 36) * 10} />
      <Roller x={304} y={222} />
      {wire >= 1 && <g fill="none">
        <path d="M142 183Q179 165 206 182L332 240" strokeWidth="6" />
        <path d="M142 183Q179 165 206 182L332 240" stroke="var(--edge)" strokeWidth="3" />
      </g>}
      <Roller x={253} y={245} />
      <Press />
      <Conveyor clips={clips} />
    </svg>
  </div>;
});
