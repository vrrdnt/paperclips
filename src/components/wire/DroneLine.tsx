import { memo, useContext, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { PanelVisibility } from '../ui/PanelVisibility';
import { FactoryYard, yardViews } from './FactoryYard';
import { OrbitalMill } from './OrbitalMill';
import { lineSpeed, orbitViews, type Drive, type Step } from './orbitFlow';
import { HANDOFF, TICKS_PER_UNIT, type Route } from './transfer';

export type { Step } from './orbitFlow';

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
  return time;
}

export const steps = Object.keys(orbitViews) as Step[];

export function description(route: Route, step: Step) {
  const h = route.harvester === 'working';
  const w = route.winder === 'working';
  const f = route.factory === 'working';
  const carriers = tr(route.orbit ? 'wireMill.probes' : 'wireMill.drones');
  if (step === 'live' && h && w && f) return tr(route.orbit ? 'wireMill.orbitRunning' : 'wireMill.running', { carriers });
  if (step === 'pass' && !route.orbit && h && w) return tr('wireMill.furnace');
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
  const delivery = route.orbit ? 'wireMill.orbitLoad' : 'wireMill.handWire';
  const wire = w ? tr(f ? delivery : 'wireMill.storeWire')
    : tr(f ? 'wireMill.useWire' : 'wireMill.wireStopped');
  return step === 'load' ? wire : `${matter} ${wire}`;
}

export interface LineRoute extends Route, Drive { fleet: string }
interface Props extends LineRoute { ticks: number; step?: Step }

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
  const view = step ?? 'live';
  const moving = lineSpeed(route, view) > 0 || (route.orbit && view === 'live' && route.cruise > 0);
  const animate = moving && visible && nearby && !reduced;
  const time = useFlight(animate ? ticks / TICKS_PER_UNIT : HANDOFF, animate, !!step);
  return <Drawing {...route} step={step} drawing={drawing} time={time} animate={animate} />;
});

// A parked or offscreen drawing keeps the same pose between display samples.
// Only the meter below it needs to respond to a changing production rate.
const Drawing = memo(function Drawing({ drawing, time, animate, step, ...route }: LineRoute & {
  animate: boolean;
  drawing: RefObject<SVGSVGElement | null>; time: number; step?: Step;
}) {
  useLocale();
  const view = step ?? 'live';
  const focus = !route.orbit && view === 'wind' && route.winder === 'absent' ? 'live' : view;
  const box = route.orbit ? orbitViews[focus].box : yardViews[focus].box;
  const label = description(route, view);
  return <svg ref={drawing} className="drone-line workshop-art" viewBox={box} role="img" aria-label={label}
    data-line={route.orbit ? 'orbit' : 'surface'}
    data-harvest={route.harvester} data-winding={route.winder} data-press={route.factory}
    fill="none" stroke="var(--cut)" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round">
    <title>{label}</title>
    {route.orbit
      ? <OrbitalMill key={focus} route={route} time={time} view={focus} animate={animate} />
      : <FactoryYard key={focus} route={route} time={time} view={focus} animate={animate} />}
    {!step && <g transform={route.orbit ? 'translate(368 -22)' : 'translate(699 36) scale(2)'}
      stroke="currentColor" strokeWidth="1.8">
      <circle r="6.5" /><path d="M5 5l5 5M-3 0h6M0 -3v6" />
    </g>}
  </svg>;
});
