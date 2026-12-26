import { memo, useContext, useEffect, useId, useRef } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { PanelVisibility } from '../ui/PanelVisibility';
import { FlyingProbe } from './ProbeDiagram';
import { starBands, surveyGrid, surveyOrigin, surveyCoverage, surveyedArea, surveyFront } from './survey';

const accent = 'var(--accent)', light = 'var(--text)', steel = 'var(--chart-neutral)';
const { x, y } = surveyOrigin;

// Fixed landmarks provide the same bearings after a reload or a pause.
const StarChart = memo(function StarChart({ id }: { id: string }) {
  return <g id={id + 'sky'} strokeLinecap="round">
    <ellipse cx="180" cy="81" rx="146" ry="60" transform="rotate(-9 180 81)" fill={`url(#${id}glow)`} />
    {starBands().map((path, i) => <path key={i} d={path} stroke={[steel, light, accent, light][i]}
      strokeWidth={[.85, 1, 1.4, 1.7][i]} opacity={[.58, .8, .95, 1][i]} />)}
    <g stroke={accent} strokeWidth=".8">
      <path d="M86 67 126 38 176 52 213 27 254 47 305 35 325 75 293 103 259 91 220 115 177 124 144 90 86 67 52 91 72 125 111 116 144 90 180 81 176 52M254 47 224 70 259 91M224 70 180 81 220 115"
        opacity=".65" strokeDasharray="2 2" />
      {[[86,67],[126,38],[176,52],[213,27],[254,47],[305,35],[325,75],[293,103],[259,91],
        [220,115],[177,124],[52,91],[72,125],[111,116],[224,70]].map(([a,b]) =>
        <use key={a} href={`#${id}star`} x={a} y={b} />)}
    </g>
    <g transform="translate(180 81) rotate(-10)" stroke={accent}>
      <ellipse rx="21" ry="8" strokeDasharray="2 3" />
      <circle r="7" fill="var(--chart-bg)" strokeWidth="1.5" />
      <path d="M-18 0Q-11 0-7-6Q0-16 7-6Q11 0 18 0Q0 8-18 0Z" strokeWidth="1.4" />
      <path d="M-17 0Q0 5 17 0" stroke={light} strokeWidth="1.6" />
    </g>
    <g transform="translate(325 75) rotate(-23)" stroke={light}>
      <circle r="5.8" fill={accent} /><path d="M-6-1Q-21 4 0 3T6-1" strokeWidth="1.3" />
    </g>
  </g>;
});

const Coverage = memo(function Coverage({ id, count, radius, complete }: {
  id: string; count: number; radius: number; complete: boolean;
}) {
  const sky = '#' + id + 'sky';
  const front = surveyFront(count);
  return <>
    <defs>
      <radialGradient id={id + 'glow'}>
        <stop stopColor={accent} stopOpacity=".7" />
        <stop offset=".36" stopColor={steel} stopOpacity=".28" />
        <stop offset="1" stopColor={steel} stopOpacity="0" />
      </radialGradient>
      <pattern id={id + 'fog'} width="5" height="5" patternUnits="userSpaceOnUse">
        <path d="M0 5 5 0" stroke={steel} strokeWidth=".55" opacity=".28" />
      </pattern>
      <g id={id + 'star'}>
        <circle r="3" fill="var(--chart-bg)" />
        <path d="M-4 0H4M0-4V4" stroke={light} strokeWidth="1.2" />
      </g>
      <StarChart id={id} />
      <clipPath id={id + 'extent'}>
        {count > 0 && <path d={surveyedArea(count)} />}
        {front && radius > 0 && <path d={front.d}
          transform={`translate(${front.x} ${front.y}) scale(${radius / 9}) translate(${-front.x} ${-front.y})`} />}
      </clipPath>
    </defs>
    {!complete && <>
      <use href={sky} opacity=".29" />
      <path d="M0 0H360V162H0Z" fill={`url(#${id}fog)`} />
      <path d={surveyGrid} stroke={steel} strokeWidth=".55" opacity=".22" />
    </>}
    <g clipPath={complete ? undefined : `url(#${id}extent)`}>
      <rect width="360" height="162" fill="var(--chart-bg)" />
      <rect width="360" height="162" fill={accent} opacity=".06" />
      <use href={sky} />
      {!complete && <path d={surveyGrid} stroke={accent} strokeWidth=".7" opacity=".32" />}
    </g>
  </>;
});

export function SurveyMap({ percent, speed, snap }: { percent: number; speed: number; snap: DisplaySnapshot }) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const active = useContext(PanelVisibility);
  const reduced = useReducedMotion();
  const coverage = surveyCoverage(percent);
  const moving = active && !reduced && speed > 0 && !coverage.complete;
  const rate = Math.min(3, .8 + Math.log10(1 + speed * 100) * .46);
  useEffect(() => {
    const scene = svg.current;
    if (!scene || !moving || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries =>
      scene.toggleAttribute('data-away', !entries[entries.length - 1].isIntersecting));
    observer.observe(scene);
    return () => { observer.disconnect(); scene.removeAttribute('data-away'); };
  }, [moving]);
  return <svg ref={svg} viewBox="0 0 360 162" className="survey-chart" aria-hidden="true"
    fill="none" strokeLinejoin="round" strokeLinecap="round" data-moving={moving}
    data-sectors={coverage.count} data-complete={coverage.complete || undefined}>
    <Coverage id={id} {...coverage} />
    <path d="M7 18V7H18M342 7H353V18M7 144V155H18M342 155H353V144M180 5v5M180 152v5M5 81h5M350 81h5"
      stroke={coverage.complete ? 'var(--success)' : accent} strokeWidth="1.4" />
    <g transform={`translate(${x} ${y})`}>
      {!coverage.count && coverage.radius > 0 && <circle r="10" pathLength="9" transform="rotate(-90)"
        stroke={accent} strokeWidth="1.5" strokeDasharray={`${coverage.radius} 9`} />}
      {moving && <circle className="survey-ping" r="6" stroke={accent} style={{ animationDuration: `${3.6 / rate}s` }} />}
      <path d="M0-5 5 0 0 5-5 0Z" fill={accent} stroke="var(--chart-bg)" strokeWidth="1.4" />
    </g>
    {snap.probeCount >= 1 && <g transform="translate(9 118)">
      <path d="M0 5 5 0H72L84 12V33H0Z" fill="var(--chart-bg)" stroke={steel} />
      <g transform="translate(1 -2) scale(.23)"><FlyingProbe snap={snap} /></g>
    </g>}
    {coverage.complete && <path d="M321 132l7 7 14-16" stroke="var(--success)" strokeWidth="3" />}
  </svg>;
}
