// Local machine coordinates. X runs down the belt, Y across it, Z up.
// Each bend uses two cubic quarter-circles. The return leg sits slightly
// above the outer loop, with both cut ends lifted off the belt.
type Point = [number, number, number];
type Segment = ['M' | 'L', Point] | ['C', Point, Point, Point];
const k = .55228475;
const wire: Segment[] = [
  ['M', [-12, -10, 4]],
  ['L', [-12, 18, 2]],
  ['C', [-12, 18 + 12 * k, 2], [-12 * k, 30, 2], [0, 30, 2]],
  ['C', [12 * k, 30, 2], [12, 18 + 12 * k, 2], [12, 18, 2]],
  ['L', [12, -21, 2]],
  ['C', [12, -21 - 9 * k, 2], [3 + 9 * k, -30, 2], [3, -30, 2]],
  ['C', [3 - 9 * k, -30, 2], [-6, -21 - 9 * k, 2], [-6, -21, 2]],
  ['L', [-6, 16, 3]],
  ['C', [-6, 16 + 6 * k, 3], [-6 * k, 22, 3], [0, 22, 3]],
  ['C', [6 * k, 22, 3], [6, 16 + 6 * k, 3], [6, 16, 3]],
  ['L', [6, -13, 5]],
];

export function gauge(twin: boolean) {
  return twin ? .69 : 1;
}

const slope = .46;
const widthScale = (twin: boolean) => twin ? .53 : 1;
export const along = (u: number, v: number, down = 0) => `translate(${u + v} ${slope * (u - v) + down})`;
export const lane = (twin: boolean, row: number) => twin ? 29 + row * 42 : 51;

export function clipPath(twin: boolean, pitch = 0, roll = 0, shadow = false) {
  const a = Math.cos(pitch), b = Math.sin(pitch);
  const c = Math.cos(roll), d = Math.sin(roll);
  const size = gauge(twin);
  function project([x, y, z]: Point) {
    const height = shadow ? 0 : z * size;
    const u = x * size * a + height * b;
    const down = x * size * b - height * a;
    const width = y * widthScale(twin);
    const v = width * c - down * d;
    const screenY = slope * (u - v) + width * d + down * c;
    return (u + v).toFixed(2) + ' ' + screenY.toFixed(2);
  }
  let path = '';
  for (const segment of wire) {
    path += segment[0] + project(segment[1]);
    if (segment[0] === 'C') path += ' ' + project(segment[2]) + ' ' + project(segment[3]);
  }
  return path;
}

export const PITCH = 38;
export const EDGE = 3 * PITCH;

// A sphere around the bent wire bounds every rotation. Project its radii
// onto screen X and Y and include the stroke. Both lanes move down and
// right, so once the last lane clears either edge it cannot come back.
export function exitBounds(twin: boolean, right: number, bottom: number) {
  const size = gauge(twin);
  const radius = Math.hypot(12 * size, 30 * widthScale(twin), 5 * size);
  const side = radius * Math.SQRT2 + 2.5 * size;
  const height = radius * Math.hypot(slope, slope, 1) + 3.5 * size;
  return {
    x: right - (EDGE + lane(twin, 0)) + side,
    y: bottom - slope * (EDGE - lane(twin, 1)) + height,
  };
}

export function pastEdge(drop: ReturnType<typeof fall>, bounds: ReturnType<typeof exitBounds>) {
  return drop.x > bounds.x || slope * drop.x + drop.down > bounds.y;
}

const slide = 220;
const spin = 4.2;
const gravity = 1280; // drawing units per second squared

// The lip supports the trailing edge while the center of mass goes over.
// At release, preserve both components of velocity. Once clear, only
// gravity accelerates the clip and it continues rotating freely.
export function fall(age: number, speed: number, twin: boolean) {
  const half = 12 * gauge(twin);
  const contact = (Math.sqrt(speed * speed + 2 * slide * half) - speed) / slide;
  const t = Math.min(age, contact);
  const distance = speed * t + slide * t * t / 2;
  const angle = spin * t * t / (2 * contact);
  const c = Math.cos(angle), s = Math.sin(angle);
  const airborne = age - t;
  const vx = (speed + slide * t) * c - half * s * spin;
  const vy = (speed + slide * t) * s + half * c * spin;
  return {
    x: distance * c + vx * airborne,
    down: distance * s + vy * airborne + gravity * airborne * airborne / 2,
    pitch: angle + spin * airborne,
    roll: airborne * 1.3,
  };
}
