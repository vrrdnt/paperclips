import { slope } from '../workshop/clipGeometry';

// Heights are relative to the carrier. The lower flange is the registration
// surface, including while a reel changes size in orbit.
export const yardRig = {
  rim: 12, base: 6, top: -8, lip: 2, axle: 4, full: 10, bottom: 5, pitch: 1.8, gauge: 1.04, index: 20,
};
export const orbitalRig = {
  rim: 17, base: 10, top: -12, lip: 3, axle: 5.5, full: 14.5, bottom: 10, pitch: 2.9, gauge: 1.65, index: 180,
};
type Rig = typeof yardRig;
export const socket = 15;

export function reelSize(batch: number) {
  return batch === 1 ? .86 : batch === 2 ? .96 : 1.06;
}

export function coilTurns(fill: number, seated: boolean) {
  return Math.min(7, (seated ? 7 : 14) * fill);
}

export function windingRadius(rig: Rig, fill: number) {
  return rig.axle + (rig.full - rig.axle) * fill;
}

export function topPose(rig: Rig, fill: number) {
  // Leave room for the last turn under the overhanging flange. Once
  // it pays out, the lid can close all the way onto the base.
  const clearance = 4.4 * Math.min(1, 15 * fill) * (1 - fill);
  return {
    y: rig.base - (rig.base - rig.top) * fill - clearance,
    turn: rig.index + 720 * (1 - fill),
  };
}

export interface Thread {
  stage: 'wind' | 'press';
  // The strand occupies the lowest turn, in the machine's coordinates.
  d: string;
  x: number;
  y: number;
  scale: number;
  // Positive while threading the rollers, negative as they draw in the end.
  offset?: number;
  behind?: boolean;
}

export interface Wheel { x: number; y: number; r: number }

export const distributor = { x: 338, y: 205, r: 9 };

// Solve in the plane of the deck, where the ellipses are circles.
// A negative radius passes the strand around the far side of a guide.
export function tangent(a: Wheel, b: Wheel) {
  const x = b.x - a.x, y = (b.y - a.y) / slope;
  const delta = a.r - b.r;
  const square = x * x + y * y;
  const length = Math.sqrt(square - delta * delta);
  const nx = (x * delta - y * length) / square;
  const ny = (y * delta + x * length) / square;
  const point = (wheel: Wheel) => ({
    x: wheel.x + nx * wheel.r, y: wheel.y + ny * wheel.r * slope,
  });
  return { from: point(a), to: point(b) };
}

export function payOut(reel: Wheel, point: { x: number; y: number }) {
  const { x, y, r } = reel;
  return `M${x - r} ${y}A${r} ${r * slope} 0 0 0 ${point.x} ${point.y}`;
}

export function span(p: { x: number; y: number }) {
  return `L${p.x} ${p.y}`;
}

interface Winding {
  fill: number;
  extend: number;
  takeUp: number;
  close: number;
}

// The cutter is on the distributor. Only the free span changes length,
// leaving both contact points fixed as the tail winds onto the reel.
export function windSpan(source: Wheel, reel: Wheel, winding: Winding, side: 'left' | 'right' | 'rear') {
  const { extend, takeUp, close, fill } = winding;
  const rear = side === 'rear', left = side === 'left';
  const contact = rear || left ? tangent(source, reel) : tangent(reel, source);
  const guide = rear || left ? contact.from : contact.to;
  const coil = rear || left ? contact.to : contact.from;
  const onLine = (u: number) => ({
    x: guide.x + (coil.x - guide.x) * u, y: guide.y + (coil.y - guide.y) * u,
  });
  const a = onLine(takeUp);
  let d = `M${a.x} ${a.y}` + span(onLine(extend));
  // The rear core takes the lead on its far face. At the front, the
  // last few degrees of the free end wind flat before the magnet lifts.
  if (!rear && extend === 1 && fill > 0) {
    const angle = Math.atan2((coil.y - reel.y) / slope, coil.x - reel.x);
    const point = (a: number) => ({
      x: reel.x + Math.cos(a) * reel.r, y: reel.y + Math.sin(a) * reel.r * slope,
    });
    if (close > 0) {
      const tail = point(angle + ((left ? Math.PI : 0) - angle) * close);
      d = `M${tail.x} ${tail.y}`;
    }
    // Trace the first turn from the point of contact. A whole arc would
    // otherwise appear in a single frame as the strand reaches the core.
    const wrap = Math.min(1, coilTurns(fill, false));
    const end = point(angle + ((left ? 0 : Math.PI) - angle) * wrap);
    d += `A${reel.r} ${reel.r * slope} 0 0 ${left ? 0 : 1} ${end.x} ${end.y}`;
  }
  return d;
}
