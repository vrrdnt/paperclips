import { memo, useContext, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { PanelVisibility } from '../ui/PanelVisibility';
import { Craft } from './Craft';
import { Dock, Quarry, Stations } from './Stations';
import { OrbitalMill } from './OrbitalMill';
import { HANDOFF, TICKS_PER_UNIT, transfer, type Route } from './transfer';

// Interpolate the ten display samples per second. There is no independent
// production timer, and no work to catch up after a background interval.
function useFlight(ticks: number, animate: boolean, expanded: boolean) {
  const lastPaint = useRef(0);
  const current = useRef(ticks);
  const [time, setTime] = useState(ticks);
  useLayoutEffect(() => {
    if (!animate) return;
    const from = current.current;
    const delta = ticks - from;
    if (!delta) return;
    if (delta < 0 || delta > 30) {
      current.current = ticks;
      setTime(ticks);
      return;
    }
    const start = performance.now();
    const frameMs = expanded ? 16 : 32;
    let id: number;
    const paint = (now: number) => {
      const fraction = Math.min(1, Math.max(0, now - start) / 100);
      current.current = from + delta * fraction;
      // The small drawing moves only a few CSS pixels between samples.
      // Keep the enlarged view smooth and skip redundant high-refresh frames.
      if (fraction === 1 || now - lastPaint.current >= frameMs) {
        lastPaint.current = now;
        setTime(current.current);
      }
      if (fraction < 1) id = requestAnimationFrame(paint);
    };
    id = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(id);
  }, [ticks, animate, expanded]);
  return animate ? time : HANDOFF;
}

// The close-ups show a single instant. They never issue a game command.
const views = {
  live: { box: '0 0 360 120', tick: HANDOFF },
  pass: { box: '0 0 239 120', tick: HANDOFF },
  wind: { box: '121 1 119 80', tick: 231 },
  load: { box: '126 0 234 120', tick: 341 },
  press: { box: '202 2 158 118', tick: 12 },
};
export type Step = keyof typeof views;
const orbitBoxes: Record<Step, string> = {
  live: views.live.box,
  pass: '0 0 220 115',
  wind: '115 0 120 112',
  load: '125 0 235 115',
  press: '208 0 152 114',
};
export const steps = Object.keys(views) as Step[];

export function description(route: Route, step: Step) {
  const h = route.harvester === 'working';
  const w = route.winder === 'working';
  const f = route.factory === 'working';
  const carriers = tr(route.orbit ? 'wireMill.probes' : 'wireMill.drones');
  if (step === 'live' && h && w && f) return tr(route.orbit ? 'wireMill.orbitRunning' : 'wireMill.running', { carriers });
  const matter = h ? tr(w ? 'wireMill.handOver' : 'wireMill.storeMatter', { carriers })
    : tr(w ? 'wireMill.useMatter' : 'wireMill.matterStopped', { carriers });
  if (step === 'pass') return matter;
  if (step === 'wind') {
    if (!w) return tr('wireMill.windIdle');
    return tr(route.orbit ? 'wireMill.orbitWind' : 'wireMill.windDetail');
  }
  if (step === 'press') {
    if (route.factory === 'absent') return tr('wireMill.noFactories');
    if (!f) return tr('wireMill.wireStopped');
    if (!w) return tr('wireMill.useWire');
    return tr(route.orbit ? 'wireMill.orbitPress' : 'wireMill.pressDetail');
  }
  if (step === 'load' && route.orbit && w && f) return tr('wireMill.orbitLoad');
  const wire = w ? tr(f ? 'wireMill.handWire' : 'wireMill.storeWire')
    : tr(f ? 'wireMill.useWire' : 'wireMill.wireStopped');
  return step === 'load' ? wire : `${matter} ${wire}`;
}

interface Props extends Route { ticks: number; step?: Step }

export const DroneLine = memo(function DroneLine({ ticks, step, ...route }: Props) {
  const visible = useContext(PanelVisibility);
  const reduced = useReducedMotion();
  const drawing = useRef<SVGSVGElement>(null);
  const [nearby, setNearby] = useState(true);
  useEffect(() => {
    if (!drawing.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      setNearby(entries[entries.length - 1].isIntersecting);
    });
    observer.observe(drawing.current);
    return () => observer.disconnect();
  }, []);
  const moving = route.harvester === 'working' || route.winder === 'working' || route.factory === 'working';
  const view = step ?? 'live';
  const animate = moving && visible && nearby && !reduced && view === 'live';
  const time = useFlight(animate ? ticks / TICKS_PER_UNIT : HANDOFF, animate, !!step);
  return <Drawing {...route} step={step} drawing={drawing} time={time} />;
});

// A parked or offscreen drawing keeps the same pose between display samples.
// Only the meter below it needs to respond to a changing production rate.
const Drawing = memo(function Drawing({ drawing, time, step, ...route }: Route & {
  drawing: RefObject<SVGSVGElement>; time: number; step?: Step;
}) {
  useLocale();
  const view = step ?? 'live';
  const isolate = view === 'wind' && route.winder !== 'absent';
  const box = view === 'wind' && !isolate ? views.live.box
    : route.orbit ? orbitBoxes[view] : views[view].box;
  const frame = transfer(view === 'live' ? time : views[view].tick, route);
  const label = description(route, view);
  return <svg ref={drawing} className="drone-line" viewBox={box} role="img" aria-label={label}
    data-line={route.orbit ? 'orbit' : 'surface'}
    data-harvest={route.harvester} data-winding={route.winder} data-press={route.factory}
    fill="none" stroke="var(--mill-ink)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
    <title>{label}</title>
    {route.orbit ? <OrbitalMill route={route} frame={frame} isolate={isolate || view === 'pass'} /> : <>
      {!isolate && <>
        {view !== 'pass' && <Dock frame={frame} running={route.factory === 'working'} />}
        <Quarry available={route.source} stored={route.matter} pass={view === 'pass'} />
        {route.harvester === 'working' && <path d="M70 73h16l-4 -3m4 3 -4 3" stroke="var(--accent)" />}
        {view !== 'pass' && view !== 'press' && route.winder === 'working' && <path d="M158 76h28l-4 -3m4 3 -4 3" stroke="currentColor" />}
        {view !== 'pass' && <Stations status={route.factory} frame={frame} stored={route.wire && view !== 'press'} />}
      </>}
      {view !== 'press' && <Craft route={route} frame={frame} isolate={isolate} />}
    </>}
    {!step && <g transform="translate(341 16)" stroke="currentColor" strokeWidth="1.8">
      <circle r="6.5" /><path d="M5 5l5 5M-3 0h6M0 -3v6" />
    </g>}
  </svg>;
});
