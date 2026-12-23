import { memo, useContext, useEffect, useId, useRef } from 'react';
import type { CSSProperties } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { FlyingProbe } from '../fleet/ProbeDiagram';
import { PanelVisibility } from './PanelVisibility';

const hot = 'var(--accent)', light = 'var(--craft-plate)', steel = 'var(--craft-metal)';
const dark = 'var(--chart-bg)', edge = 'var(--craft-ink)';

function Planet({ x, y, r, ring }: { x: number; y: number; r: number; ring?: boolean }) {
  return <g transform={`translate(${x} ${y}) rotate(-19) scale(${r / 30})`} data-body="planet">
    {ring && <path d="M-55 0C-55-14 55-14 55 0" stroke={steel} strokeWidth="4" />}
    <circle r="30" fill={ring ? hot : steel} stroke={edge} strokeWidth="2" />
    <path d="M-27-11Q-13-6 27-12M-29-5Q0 0 29-7M-26 12Q11 17 27 11M-21 19Q0 23 22 19"
      stroke={edge} strokeWidth="2.8" opacity=".55" />
    <path d="M-21-20Q-5-23 15-20M-15 5h13M6 4l17-2" stroke={light} strokeWidth="2.2" />
    <path d="M-2-30A30 30 0 0 1 -2 30Q32 6-2-30" fill={edge} opacity=".68" stroke="none" />
    {ring && <>
      <path d="M-32-8C-85 1-32 18 33 9Q75 1 32-8" stroke={edge} strokeWidth="7" />
      <path d="M-32-8C-85 1-32 18 33 9Q75 1 32-8" stroke={steel} strokeWidth="4" />
      <path d="M-32-4C-71 5-6 12 34 5Q58 1 32-4" stroke={light} />
    </>}
    <path d="M-27-9Q-22-25-6-28" stroke={light} strokeWidth="2.1" />
  </g>;
}

function Sun({ x, y, r, color, pulsar = false }: { x: number; y: number; r: number; color: string; pulsar?: boolean }) {
  return <g data-body={pulsar ? 'pulsar' : 'star'} transform={`translate(${x} ${y}) rotate(-24) scale(${r / 16})`} stroke={color}>
    <circle r="22" strokeDasharray="1 4" opacity=".7" />
    <circle r="19" strokeWidth="2" opacity=".45" />
    <circle r="15" fill={color} />
    <path d="M-10 5Q-5 11 2 10M-8-9Q-3-13 4-11M7-8l4 6M-4-15C-10-31-23-25-14-12M13 9Q25 16 12 19"
      stroke={dark} strokeWidth="2" opacity=".45" />
    {pulsar ? <>
      <path d="M-5-14 0-72 5-14M-5 14 0 72 5 14" fill={color} />
      <ellipse rx="39" ry="8" transform="rotate(12)" strokeWidth="2" />
    </> : <path d="M0-34v9M0 25v6M-34 0h9M25 0h9" strokeWidth="1.5" />}
  </g>;
}

function Rock({ x, y, scale }: { x: number; y: number; scale: number }) {
  return <g data-body="asteroid" transform={`translate(${x} ${y}) scale(${scale})`} stroke={edge} strokeWidth="1.6">
    <path d="M-14-4-5-13 7-11 15-4 13 7 1 12-12 8Z" fill={steel} />
    <path d="M-14-4-3-6 2 4 13 7 1 12-12 8Z" fill="var(--craft-shadow)" />
    <path d="M-5-13-3-6 7-11M2 4 15-4M1 12 2 4" />
    <path d="M-11-5-5-11 5-10" stroke={light} />
  </g>;
}

const Systems = memo(function Systems() {
  return <>
    <Planet x={278} y={44} r={28} ring />
    <Sun x={94} y={18} r={6} color="var(--text)" />
    <Sun x={496} y={93} r={25} color={hot} />
    <Sun x={533} y={65} r={8} color="var(--text)" />
    <Planet x={706} y={43} r={20} />
    <g transform="translate(935 61) rotate(-15)" data-body="black-hole">
      <path d="M-59 2H59M-43-1Q-26-2-20-17C-11-35 12-35 21-17Q25-2 43-1" stroke={hot} strokeWidth="3" />
      <circle r="21" fill="#080c10" stroke={hot} strokeWidth="2" />
      <path d="M-50 0Q0 18 50 0Q0 7-50 0" stroke={hot} fill={hot} />
      <path d="M-21-4C-11-34 14-26 20-7M-41 1Q0 12 41 1M-15 16Q0 32 15 16" stroke="var(--text)" strokeWidth="1.4" />
      <path d="M-52 5Q-8 24 53 5M-22-18Q0-44 22-18" stroke={hot} opacity=".62" />
    </g>
    <Sun x={1150} y={47} r={10} color="var(--chart-neutral)" pulsar />
    <Sun x={1328} y={100} r={16} color="var(--danger)" />
    <Planet x={1540} y={70} r={34} ring />
    <circle cx="1588" cy="27" r="6" fill={steel} />
  </>;
});

// Two copies of each strip meet outside the viewport. No timer, per-frame
// random sampling or simulation state is needed to move the scenery.
function Strip({ id, span, seconds, children }: {
  id: string; span: number; seconds: number; children: React.ReactNode;
}) {
  return <g className="flight-strip" style={{ '--travel': `-${span}px`, animationDuration: `${seconds}s` } as CSSProperties}>
    <g id={id}>{children}</g><use href={`#${id}`} x={span} />
  </g>;
}

const Sky = memo(function Sky({ id, wake, fleet, drifters }: {
  id: string; wake: number; fleet: boolean; drifters: boolean;
}) {
  return <>
    <Strip id={id + 'stars'} span={480} seconds={44}>
      {Array.from({ length: 76 }, (_, n) => {
        const x = 5 + (n * 137 + n * n * 7) % 466, y = 3 + (n * 71 + n * n * 13) % 123;
        return <path key={n} d={n % 13 ? `M${x} ${y}h${1 + (n % 4 ? 0 : wake)}` : `M${x - 2} ${y}h4m-2-2v4`}
          opacity={.25 + n % 5 * .13} strokeWidth={n % 7 ? 1 : 1.6} />;
      })}
    </Strip>
    <Strip id={id + 'worlds'} span={1710} seconds={72}><Systems /></Strip>
    <Strip id={id + 'traffic'} span={866} seconds={23}>
      {fleet && <use href={`#${id}ship`} transform="translate(241 97) scale(.15)" />}
      {drifters && <g data-body="drifter" transform="translate(427 25)" stroke="var(--danger)" strokeWidth="1.8">
        <path d="M-19 0 0-10 16 0 0 10ZM0-10 9-16 5-5M0 10 9 16 5 5" fill={dark} />
        <path d="M-12 0H7M-5-4 1 0-5 4" />
      </g>}
      <Rock x={43} y={110} scale={.74} /><Rock x={61} y={99} scale={.34} />
      <Rock x={555} y={92} scale={1.22} /><Rock x={608} y={103} scale={.6} /><Rock x={636} y={37} scale={.38} />
    </Strip>
  </>;
});

export function OrbitChart({ percent, speed, snap }: { percent: number; speed: number; snap: DisplaySnapshot }) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const active = useContext(PanelVisibility);
  const reduced = useReducedMotion();
  const complete = percent >= 100;
  const deployed = snap.probeCount >= 1;
  const moving = active && !reduced && speed > 0 && !complete;
  const rate = Math.min(5, Math.round(65 + Math.log10(1 + speed * 100) * 72) / 100);
  const wake = Math.floor(rate * 2);
  const x = 30 + Math.sqrt(percent / 100) * 54;
  useEffect(() => {
    const scene = svg.current;
    if (!scene || !moving) return;
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      scene.toggleAttribute('data-away', !entries[entries.length - 1].isIntersecting);
    });
    observer?.observe(scene);
    return () => { observer?.disconnect(); scene.removeAttribute('data-away'); };
  }, [moving]);
  useEffect(() => {
    if (!moving) return;
    for (const layer of svg.current?.getAnimations?.({ subtree: true }) ?? []) {
      layer.updatePlaybackRate(rate);
    }
  }, [rate, moving]);
  return <svg ref={svg} viewBox="0 0 360 132" className="flight-scene" aria-hidden="true"
    fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round"
    data-moving={moving} data-region={complete ? 'complete' : percent < 1 ? 'local' : 'survey'}>
    <defs><g id={id + 'ship'}><FlyingProbe snap={snap} /></g></defs>
    <Sky id={id} wake={wake} fleet={snap.probeCount >= 2} drifters={snap.drifterCount >= 1} />
    {!deployed && <Planet x={74} y={112} r={68} />}
    {deployed && <g transform={`translate(${x} 22) scale(.53)`}>
      {speed > 0 && !complete && <path d={`M44 73h-${24 + wake * 4}M44 80h-${40 + wake * 6}M44 87h-${28 + wake * 4}`}
        stroke={hot} strokeWidth="3.2" opacity=".68" />}
      <use href={`#${id}ship`} />
    </g>}
    <path d="M7 16V7H16M344 7H353V16M7 116V125H16M344 125H353V116" stroke={complete ? 'var(--success)' : hot} />
    <path d="M30 124H330" opacity=".65" strokeDasharray="1 9" strokeWidth="3" />
    <path d={`M30 124h${percent * 3}`} stroke="var(--success)" strokeWidth="2" />
    {complete && <path d="M316 93l8 8 16-18" stroke="var(--success)" strokeWidth="3" />}
  </svg>;
}
