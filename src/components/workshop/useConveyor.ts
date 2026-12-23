import { useLayoutEffect, useRef, useState } from 'react';
import { exitBounds, fall, pastEdge, PITCH } from './clipGeometry';
import type { View } from './machine';

interface Flight { start: number; speed: number; drop: ReturnType<typeof fall> }
interface Pose { offset: number; flights: Flight[]; shaft?: number }
const rest: Pose = { offset: 0, flights: [] };

// The SVG can overflow into the margins of a tall workshop. Transform
// the actual crop into belt coordinates once per resize or view change.
// A frame can then advance without reading layout from the DOM.
function useViewport(enabled: boolean, twin: boolean, focus?: View) {
  const ref = useRef<SVGGElement>(null);
  const bounds = useRef<ReturnType<typeof exitBounds> | null>(null);
  useLayoutEffect(() => {
    const group = ref.current;
    const drawing = group?.ownerSVGElement;
    const crop = drawing?.parentElement;
    if (!enabled || !group || !drawing || !crop) return;
    const measure = () => {
      const matrix = group.getScreenCTM();
      const box = crop.getBoundingClientRect();
      bounds.current = matrix && matrix.a > 0 && matrix.d > 0
        ? exitBounds(twin, (box.right - matrix.e) / matrix.a, (box.bottom - matrix.f) / matrix.d)
        : null;
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(crop);
    observer.observe(drawing);
    return () => observer.disconnect();
  }, [enabled, twin, focus]);
  return { ref, bounds };
}

// Interpolate the game's ten display updates per second. The belt moves
// only for real output. A clip already over the lip finishes falling even
// if the last piece of wire was used up on that stroke.
export function useConveyor(angle: number, powered: boolean, twin: boolean, enabled: boolean, focus?: View) {
  const { ref, bounds } = useViewport(enabled, twin, focus);
  const [pose, draw] = useState<Pose>(rest);
  const state = useRef({ angle, powered, twin, enabled, pose: rest, pending: 0, speed: 0 });
  const frame = useRef<number | null>(null);

  useLayoutEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);

  useLayoutEffect(() => {
    const belt = state.current;
    const delta = (angle - belt.angle + 360) % 360;
    if (!enabled || !belt.enabled || powered !== belt.powered || twin !== belt.twin) {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      state.current = { angle, powered, twin, enabled, pose: rest, pending: 0, speed: 0 };
      draw(rest);
      return;
    }
    if (delta) {
      // Keep the first frame on the old angle while the new travel is
      // queued. The twin press shares this clock with the two lanes.
      if (twin && belt.pose.shaft === undefined) {
        belt.pose = { ...belt.pose, shaft: belt.angle };
        draw(belt.pose);
      }
      belt.angle = angle;
      // One indexed stroke per hand pull. Very fast clicks share a bounded
      // visual queue so the belt cannot keep running for minutes afterwards.
      const distance = powered ? delta / 90 : delta / 10;
      belt.pending = Math.min(1.5 * PITCH, belt.pending + distance * PITCH);
      belt.speed = Math.min(150, belt.pending / (powered ? .1 : .28));
    }
    // New output adds travel to the current frame. Restarting the clock on
    // every update can starve the belt on a slow display or rapid clicks.
    if (frame.current !== null || (!belt.pending && !belt.pose.flights.length)) return;
    let previous = performance.now();
    const advance = (now: number) => {
      const step = Math.min(belt.pending, belt.speed * Math.max(0, now - previous) / 1000);
      previous = now;
      belt.pending -= step;
      let offset = belt.pose.offset + step;
      const flights: Flight[] = [];
      const track = (start: number, speed: number) => {
        const age = (now - start) / 1000;
        const drop = fall(age, speed, twin);
        if (bounds.current ? pastEdge(drop, bounds.current) : age > 2) return;
        flights.push({ start, speed, drop });
      };
      for (const flight of belt.pose.flights) track(flight.start, flight.speed);
      while (offset >= PITCH / 2) {
        const over = offset - PITCH / 2;
        track(now - over / belt.speed * 1000, belt.speed);
        offset -= PITCH;
      }
      const shaft = twin ? (belt.angle - belt.pending * 90 / PITCH + 360) % 360 : undefined;
      belt.pose = { offset, flights, shaft };
      draw(belt.pose);
      frame.current = belt.pending || flights.length ? requestAnimationFrame(advance) : null;
    };
    frame.current = requestAnimationFrame(advance);
  }, [angle, powered, twin, enabled, bounds]);
  return { ref, ...pose, shaft: pose.shaft ?? angle };
}
