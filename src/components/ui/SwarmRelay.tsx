import { memo, useContext, useEffect, useRef, useState } from 'react';
import { TICK_MS } from '../../game/engine';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useGameStore } from '../../store/useGameStore';
import { PanelVisibility } from './PanelVisibility';

const ink = 'var(--craft-ink)', plate = 'var(--craft-plate)', metal = 'var(--craft-metal)';
const shade = 'var(--craft-shadow)', orange = 'var(--accent)', work = 'var(--swarm-work)', mind = 'var(--swarm-think)';

function Workshop({ orbital, active, phase }: { orbital: boolean; active: boolean; phase: number }) {
  const lift = (1 - Math.cos(phase * Math.PI * 2)) / 2;
  const stroke = Math.sin(phase * Math.PI * 2) * 3;
  const lit = active ? orange : metal;
  return <g stroke={ink} strokeWidth="1.45" data-work={active} opacity={active ? 1 : .68}>
    {/* Cast bed, conveyor rollers and the two rails of the die. */}
    <path d="M9 60L34 47H102L115 54 94 68H20Z" fill={plate} />
    <path d="M9 60H92L115 54V63L93 76H22L9 70Z" fill={shade} />
    <path d="M9 60H92V71H9Z" fill={metal} />
    <path d="M16 65H35m6 0h4m5 0h4m5 0h4" strokeWidth="2" />
    <path d="M45 49H92L110 56H62Z" fill={shade} />
    <path d="M63 57H111V64H63Z" fill={metal} />
    <path d="M68 60h37" strokeWidth="2" strokeDasharray="1 5" strokeDashoffset={-6 * phase} />
    {orbital ? <>
      <path d="M14 55V22L27 12H39V55Z" fill={metal} />
      <path d="M14 22H28V56H14ZM14 22L26 12H39L28 22Z" fill={plate} />
      <path d="M20 30v19m5-19v19" strokeWidth="2.5" />
      <path d="M27 16L55 13" strokeWidth="10" /><path d="M27 16L55 13" stroke={lit} strokeWidth="6" />
      <g transform={`rotate(${-24 * lift} 55 13)`}>
        <path d="M55 13L80 33" strokeWidth="10" /><path d="M55 13L80 33" stroke={lit} strokeWidth="6" />
        <path d="M73 31L69 38 73 42M80 31L87 34 89 39" stroke={plate} strokeWidth="2" />
      </g>
      <circle cx="54" cy="14" r="6" fill={shade} /><circle cx="54" cy="14" r="3" fill={plate} />
      <path d="M52 42H85L96 47 85 51H52Z" fill={metal} />
      <path d="M60 40V53H67V40ZM73 42V52H78V42Z" fill={plate} />
      <path d="M50 42l-7-4v9h7m0 1h-7v8l7-5" fill={lit} />
      <path d="M82 45h5m-6-5 3-3m-7 2-2-4" opacity={Math.max(0, 1 - 5 * lift)} stroke={lit} strokeWidth="2" />
    </> : <>
      <path d="M17 19L31 10H79L68 19V58H17Z" fill={plate} />
      <path d="M68 19L79 10V47L68 58Z" fill={shade} />
      <path d="M23 30H63V54H23Z" fill={ink} />
      {[0, 19].map(dx => <g key={dx} transform={`translate(${dx} 0)`}>
        <g transform={`translate(0 ${dx === 0 ? stroke : -stroke})`}>
          <path d="M31 29V43H39V29" fill={metal} />
          <path d="M27 39H43V46H27Z" fill={plate} />
        </g>
        <path d="M28 49H42V53H28Z" fill={lit} />
      </g>)}
      <path d="M14 18H69V32H14Z" fill={lit} />
      <path d="M21 21l-5 8m12-8-5 8m12-8-5 8m12-8-5 8m12-8-5 8" strokeWidth="2.5" />
      <rect x="51" y="22" width="14" height="5" rx="1" fill={active ? work : shade} />
      <path d="M72 53h11l-5-3H67m23 3h11l-5-3H85" stroke={plate} />
    </>}
    <path d="M13 69H90" stroke={lit} strokeWidth="2" strokeDasharray="3 2" />
  </g>;
}

// Row by column, with the matching element illuminated in the product.
function Matrix({ x, selected }: { x: number; selected: number[] }) {
  return <g transform={`translate(${x} 42)`}>
    <path d="M3 0H0V23H3M21 0H24V23H21" stroke={plate} />
    {Array.from({ length: 9 }, (_, i) => <rect key={i} x={4 + i % 3 * 6} y={3 + Math.floor(i / 3) * 6}
      width="4.2" height="4.2" stroke="none" fill={selected.includes(i) ? mind : metal}
      opacity={selected.includes(i) ? 1 : .39} />)}
  </g>;
}

const Processor = memo(function Processor({ orbital, active, cell: n }: { orbital: boolean; active: boolean; cell: number }) {
  const row = Math.floor(n / 3) * 3, col = n % 3;
  return <g data-thinking={active} data-cell={active ? n : undefined} opacity={active ? 1 : .62}>
    {orbital ? <g stroke={mind}>
      <path d="M254 39 268 23 294 11 315 29 332 12 344 38M268 23 290 31 315 29 344 38M294 11 290 31 302 39M315 29 320 39M268 23 277 39" />
      {[[268, 23], [294, 11], [290, 31], [315, 29], [332, 12]].map(([x, y]) =>
        <g key={x} transform={`translate(${x} ${y})`}><path d="M-6 0 0-6 6 0 0 6Z" fill={ink} /><circle r="2" fill={mind} /></g>)}
    </g> : <g stroke={mind}>
      <path d="M259 38V26H275L283 18H313L321 26H337V38M274 38V31L284 21H312L322 31V38" />
      <path d="M283 37C267 33 270 16 281 16Q285 6 297 12Q308 4 315 15C330 15 329 36 316 37Z" fill={ink} />
      <path d="M297 12V35M281 16l6 6v9M275 27h12m10-6h-5l-3-5m18-5v13h9l4-5M302 31h10l5-7" />
      <circle cx="287" cy="30" r="2" fill={mind} /><circle cx="307" cy="22" r="2" fill={mind} />
    </g>}
    <path d="M244 37H345L352 42V70L345 76H244Z" stroke={ink} fill={shade} />
    <path d="M243 37H344V70H243Z" stroke={metal} fill={ink} />
    <path d="M245 73H291M304 73H343" stroke={metal} strokeWidth="2" strokeDasharray="2 4" />
    <Matrix x={247} selected={active ? [row, row + 1, row + 2] : []} />
    <Matrix x={282} selected={active ? [col, col + 3, col + 6] : []} />
    <Matrix x={317} selected={active ? [n] : []} />
    <path d="M274 51l5 5m-5 0 5-5M309 51h5m-5 5h5" stroke={plate} strokeWidth="1.6" />
  </g>;
});

function Craft({ probe }: { probe: boolean }) {
  return <g stroke={ink} strokeWidth="1.5">
    {probe ? <>
      <path d="M-24-5H-9V5H-24ZM9-5H24V5H9Z" fill={metal} />
      <path d="M-19-5V5M-14-5V5M14-5V5M19-5V5M-24 0H24" strokeWidth=".85" />
      <path d="M0-5V-12M-8-15Q0-5 8-15" stroke={plate} strokeWidth="2" />
      <path d="M-5 5-9 13H9L5 5" fill={shade} />
    </> : <>
      <path d="M-19-6-7 1M19-6 7 1M-6 5-11 12H-15M6 5 11 12H15" stroke={plate} strokeWidth="2" />
      {[-18, 18].map(x => <g key={x} transform={`translate(${x} -7)`}>
        <ellipse rx="10" ry="4" fill={metal} /><ellipse rx="6" ry="2" fill={shade} />
        <circle r="2" fill={orange} />
      </g>)}
    </>}
    <path d="M-9-6H9L12 3 6 8H-6L-12 3Z" fill={metal} />
    <path d="M-10-5-6-9H6L10-5Z" fill={plate} />
    <rect x="-7" y="-3" width="14" height="6" rx="2" fill="var(--swarm-focus)" />
  </g>;
}

interface Props {
  position: number;
  probe: boolean;
  working: boolean;
  thinking: boolean;
  formation: number;
}

export function SwarmRelay({ position, probe, working, thinking, formation }: Props) {
  const visible = useContext(PanelVisibility);
  const reduced = useReducedMotion();
  const svg = useRef<SVGSVGElement>(null);
  const [nearby, setNearby] = useState(true);
  const [phase, setPhase] = useState({ work: 0, think: null as number | null });
  const rest = Math.min(8, Math.floor(position * 9 / 201));
  const moving = visible && nearby && !reduced && (working || thinking);
  useEffect(() => {
    if (!svg.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => setNearby(entries[entries.length - 1].isIntersecting));
    observer.observe(svg.current);
    return () => observer.disconnect();
  }, []);
  // Integrate each share over consecutive display samples. Moving the slider
  // changes the rate without jumping the arm or restarting the matrix.
  useEffect(() => {
    if (!moving) return;
    const share = position / 200;
    return useGameStore.subscribe((frame, previous) => {
      if (!frame.snap || !previous.snap || frame.revision !== previous.revision) return;
      const seconds = (frame.snap.ticks - previous.snap.ticks) * TICK_MS / 1000;
      if (seconds <= 0 || seconds > 1) return;
      setPhase(last => ({
        work: working ? (last.work + seconds * (1 - share)) % 1 : last.work,
        think: thinking ? ((last.think ?? rest) + seconds * share * 8) % 9 : last.think,
      }));
    });
  }, [moving, position, rest, working, thinking]);

  const x = 143 + position * .36;
  return <svg ref={svg} className="swarm-relay" viewBox="0 0 360 86" aria-hidden="true" data-swarm={probe ? 'probe' : 'drone'}
    stroke="currentColor" fill="none" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round">
    {probe ? <path d="M1 79Q105 57 227 86M56 79Q95 70 173 82M95 9h7m-3.5-3v6m91-6h4m16 56h5m-2-2v4" opacity=".6" />
      : <path d="M4 77H351M13 81h56m18 0h12m146 0h85" opacity=".46" />}
    <path d="M97 49H249" strokeDasharray="2 5" opacity=".6" />
    <path d={`M103 56H${x}`} stroke={work} opacity={working ? 1 : .2} />
    <path d={`M${x} 56H249`} stroke={mind} opacity={thinking ? 1 : .2} />
    <Workshop orbital={probe} active={working} phase={working && !reduced ? phase.work : 0} />
    <Processor orbital={probe} active={thinking} cell={reduced ? rest : Math.floor(phase.think ?? rest)} />
    {formation > 0 && <g transform={`translate(${x} 42)`}>
      {formation >= 2 && <g transform="translate(-22 -23) scale(.52)"><Craft probe={probe} /></g>}
      {formation >= 3 && <g transform="translate(22 -23) scale(.52)"><Craft probe={probe} /></g>}
      <Craft probe={probe} />
      <path d="M-5 19H5L0 24Z" stroke="var(--swarm-focus)" fill="var(--swarm-focus)" />
    </g>}
  </svg>;
}
