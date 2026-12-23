import { memo, useEffect, useRef, useState } from 'react';
import { ZoomIn } from 'lucide-react';
import { tr } from '../i18n';
import { useLocale } from '../i18n/react';
import { gearFor, machine, type Gear, type View } from './workshop/machine';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { DisplaySnapshot } from '../store/useGameStore';
import { Conveyor } from './workshop/Conveyor';
import { Counter } from './workshop/Counter';
import { Drive } from './workshop/Drive';
import { Feed } from './workshop/Feed';
import { FormingDie, Gantry } from './workshop/Gantry';

// The drawing uses the same two slopes throughout (±0.46). Keep the stock
// and the output separate from the press so a click only redraws moving parts.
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

const windows: Record<View, string> = {
  whole: '0 0 640 405',
  wire: '16 0 295 238',
  drive: '206 43 250 253',
  press: '294 4 269 247',
  belt: '365 197 296 222',
};

type DrawingProps = ReturnType<typeof machine> & { focus?: View; moving: boolean };

export const MachineDrawing = memo(function MachineDrawing(view: DrawingProps) {
  const { auto, mega, angle, supplied, annealed } = view;
  const twin = mega > 0;
  const lift = 3 * (1 - Math.cos(angle * Math.PI / 180));

  return <svg aria-hidden="true" viewBox={windows[view.focus ?? 'whole']} stroke="var(--cut)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <Bed />
    {auto > 0 && <Counter count={auto} />}
    {twin && <Counter count={mega} mega />}
    <Feed turns={view.turns} remaining={view.remaining} angle={angle} extrusion={view.extrusion}
      lattice={view.lattice} annealed={annealed} quantum={view.quantum} buyer={view.buyer} />
    <Press supplied={supplied} />
    <path d="M272 200l9 4v16l-9 -4Z" fill="var(--shade)" />
    <path d="M272 204l5 2v9l-5 -2Z" fill="var(--cut)" />
    <Drive count={auto} stage={view.autoStage} angle={angle} />
    {view.mounting && <Gantry count={mega} stage={view.megaStage} lift={lift} />}
    {(view.diagrams || twin) && <FormingDie diagrams={view.diagrams} twin={twin} />}
    {view.focus !== 'wire' &&
      <Conveyor clips={view.clips} twin={twin} angle={angle} powered={auto > 0 || twin}
        moving={view.moving} focus={view.focus} />}
  </svg>;
});

type ShopFrame = { snap: DisplaySnapshot; nearby: boolean; onInspect: (gear: Gear) => void };

// Skip continuous movement out of view, but still install a purchase, switch
// the loader and connect or disconnect the feed immediately. Both visibility
// transitions render the live frame, including any wire drawn while away.
function unchangedOffscreen(before: ShopFrame, after: ShopFrame) {
  if (before.nearby || after.nearby || before.onInspect !== after.onInspect) return false;
  const a = before.snap, b = after.snap;
  return a.projectFlags === b.projectFlags && a.activeArtifacts === b.activeArtifacts &&
    a.clipmakerLevel === b.clipmakerLevel && a.megaClipperLevel === b.megaClipperLevel &&
    a.wireBuyerStatus === b.wireBuyerStatus && (a.wire >= 1) === (b.wire >= 1);
}

const Assembly = memo(function Assembly({ snap, onInspect, nearby }: ShopFrame) {
  useLocale();
  const reduced = useReducedMotion();
  const [gear, shift] = useState(() => gearFor(snap));
  const next = gearFor(snap, gear);
  if (gear !== next) shift(next);
  const label = tr('workshop.inspect');
  return <>
    <MachineDrawing moving={nearby && !reduced} {...machine(snap, reduced, next)} />
    <button type="button" id="inspect-machine" className="workshop-open" title={label} aria-label={label}
      aria-haspopup="dialog" onClick={event => {
        event.currentTarget.focus({ preventScroll: true });
        onInspect(next);
      }}>
      <ZoomIn aria-hidden="true" size={19} />
    </button>
  </>;
}, unchangedOffscreen);

export function Workshop({ snap, covered, onInspect }: Omit<ShopFrame, 'nearby'> & { covered: boolean }) {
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

  return <div className="workshop" ref={frame} data-section="Production">
    <Assembly snap={snap} nearby={nearby && !covered} onInspect={onInspect} />
  </div>;
}
