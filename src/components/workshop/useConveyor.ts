import { useLayoutEffect, useRef, useState } from 'react';
import { PITCH } from './clipGeometry';

interface Flight { start: number; speed: number }
interface Pose { offset: number; flights: Flight[]; now: number }
const rest: Pose = { offset: 0, flights: [], now: 0 };

// Interpolate the game's ten display updates per second. The belt moves
// only for real output. A clip already over the lip finishes falling even
// if the last piece of wire was used up on that stroke.
export function useConveyor(angle: number, powered: boolean, twin: boolean, enabled: boolean) {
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
    belt.angle = angle;
    if (delta) {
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
      const flights = belt.pose.flights.filter(flight => now - flight.start < 1000);
      while (offset >= PITCH / 2) {
        const over = offset - PITCH / 2;
        flights.push({ start: now - over / belt.speed * 1000, speed: belt.speed });
        offset -= PITCH;
      }
      belt.pose = { offset, flights, now };
      draw(belt.pose);
      frame.current = belt.pending || flights.length ? requestAnimationFrame(advance) : null;
    };
    frame.current = requestAnimationFrame(advance);
  }, [angle, powered, twin, enabled]);
  return pose;
}
