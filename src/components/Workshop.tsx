import { memo, useEffect, useId, useRef, useState } from 'react';
import { gearFor, machine } from './workshop/machine';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { DisplaySnapshot } from '../store/useGameStore';
import { Counter } from './workshop/Counter';
import { Drive } from './workshop/Drive';
import { Feed } from './workshop/Feed';
import { FormingDie, Gantry } from './workshop/Gantry';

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

const Press = memo(function Press({ supplied }: { supplied: boolean }) {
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
      <circle cx="97" cy="25" r="3" fill={supplied ? 'var(--success)' : 'var(--danger)'} stroke="none" />
      <circle cx="110" cy="25" r="3" fill="var(--accent)" stroke="none" />
    </g>
  </>;
});

// One extra row rolls into view at the inlet while the last leaves the end.
const BeltStrip = memo(function BeltStrip({ clips, twin, moving }: { clips: number; twin: boolean; moving: boolean }) {
  const lanes = twin ? 2 : 1;
  return <>
    {Array.from({ length: 8 }, (_, i) =>
      <path key={i} d={`M${9 + (i - 2) * 19} 12v77`} stroke="var(--metal)" />)}
    {Array.from({ length: clips + (moving ? lanes : 0) }, (_, i) => {
      const row = Math.floor(i / lanes) - (moving ? 1 : 0);
      return <path key={i} transform={twin
        ? `translate(${13 + row * 38} ${15 + (i % 2) * 41}) scale(.5)`
        : `translate(${7 + row * 38} 22)`}
        d="M0 20V48a12 12 0 0 0 24 0V9a9 9 0 0 0-18 0v37a6 6 0 0 0 12 0V17"
        fill="none" stroke="var(--edge)" strokeWidth={twin ? 5 : 3} />;
    })}
  </>;
});

const Conveyor = memo(function Conveyor({ clips, twin, travel }: { clips: number; twin: boolean; travel: number | null }) {
  const windowId = useId();
  const lanes = twin ? 2 : 1;
  const moving = clips === lanes * 3 && travel !== null;
  return <g transform="translate(389 274)">
    <path d="M0 0l101 -46 114 52v20L114 72 0 20Z" fill="var(--metal)" />
    <path d="M114 52v20l101 -46V6Z" fill="var(--shade)" />
    <path d="M0 0l101 -46 114 52 -101 46Z" fill="var(--shade)" />
    <g className="workshop-belt" transform="matrix(1 .46 1 -.46 0 0)">
      <path d="M0 0H114V101H0V91H114V10H0Z" fill="var(--edge)" />
      <clipPath id={windowId}><rect y="10" width="114" height="81" /></clipPath>
      <g clipPath={`url(#${windowId})`}>
        <g transform={`translate(${moving ? travel : 0} 0)`}>
          <BeltStrip clips={clips} twin={twin} moving={moving} />
        </g>
        {twin && <path d="M0 48H114v5H0Z" fill="var(--metal)" />}
      </g>
    </g>
    <path d="M9 15l96 44M124 58l81 -37" strokeDasharray="1 12" strokeWidth="4" />
  </g>;
});

const Bed = memo(function Bed() {
  return <>
    {/* Feet, bed and mounting bolts. */}
    <path d="M18 235l203 -94 394 182 -204 78Z" fill="var(--cut)" stroke="none" opacity=".45" />
    <path fill="var(--shade)" d="M74 203v29l28 13 24 -11v-28Zm296 135v35l26 12 28 -13v-34Zm139 -50v31l26 12 24 -11v-32Z" />
    <path fill="var(--metal)" d="M50 178v27l346 159 170 -78v-27Z" />
    <path fill="var(--shade)" d="M396 337v27l170 -78v-27Z" />
    <path fill="var(--edge)" d="M50 178l170 -78 346 159 -170 78Z" />
    <path d="M58 189l329 151M58 197l329 151" strokeWidth="1.5" />
    <ellipse cx="81" cy="178" rx="6" ry="3" fill="var(--metal)" />
    <ellipse cx="396" cy="327" rx="6" ry="3" fill="var(--metal)" />
  </>;
});

const Drawing = memo(function Drawing(view: ReturnType<typeof machine>) {
  const { auto, mega, angle, supplied, annealed } = view;
  const twin = mega > 0;
  const lift = 3 * (1 - Math.cos(angle * Math.PI / 180));
  const travel = auto || mega ? (angle % 180) * 38 / 180 : null;

  return <svg viewBox="0 0 640 405" stroke="var(--cut)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <Bed />
    {auto > 0 && <Counter count={auto} />}
    {twin && <Counter count={mega} mega />}
    <Feed turns={view.turns} angle={angle} extrusion={view.extrusion}
      lattice={view.lattice} annealed={annealed} quantum={view.quantum} buyer={view.buyer} />
    <Roller x={304} y={222} />
    {supplied && <g fill="none" className="workshop-wire">
      <path d="M142 183Q179 165 206 182L332 240" strokeWidth="6" />
      <path d="M142 183Q179 165 206 182L332 240" stroke={annealed ? 'var(--copper)' : 'var(--edge)'} strokeWidth="3" />
    </g>}
    <Roller x={253} y={245} />
    <Press supplied={supplied} />
    <Drive count={auto} stage={view.autoStage} angle={angle} />
    {view.mounting && <Gantry count={mega} stage={view.megaStage} lift={lift} />}
    {(view.diagrams || twin) && <FormingDie diagrams={view.diagrams} twin={twin} />}
    <Conveyor clips={view.clips} twin={twin} travel={travel} />
  </svg>;
});

type ShopFrame = { snap: DisplaySnapshot; nearby: boolean };

// Skip continuous movement out of view, but still install a purchase, switch
// the loader and connect or disconnect the feed immediately. Both visibility
// transitions render the live frame, including any wire drawn while away.
function unchangedOffscreen(before: ShopFrame, after: ShopFrame) {
  if (before.nearby || after.nearby) return false;
  const a = before.snap, b = after.snap;
  return a.projectFlags === b.projectFlags && a.activeArtifacts === b.activeArtifacts &&
    a.clipmakerLevel === b.clipmakerLevel && a.megaClipperLevel === b.megaClipperLevel &&
    a.wireBuyerStatus === b.wireBuyerStatus && (a.wire >= 1) === (b.wire >= 1);
}

const Assembly = memo(function Assembly({ snap }: ShopFrame) {
  const reduced = useReducedMotion();
  const [gear, shift] = useState(() => gearFor(snap));
  const next = gearFor(snap, gear);
  if (gear !== next) shift(next);
  return <Drawing {...machine(snap, reduced, next)} />;
}, unchangedOffscreen);

export function Workshop({ snap }: { snap: DisplaySnapshot }) {
  const frame = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(true);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      setNearby(entries[entries.length - 1].isIntersecting);
    }, { rootMargin: '80px 0px' });
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  return <div className="workshop" ref={frame} aria-hidden="true">
    <Assembly snap={snap} nearby={nearby} />
  </div>;
}
