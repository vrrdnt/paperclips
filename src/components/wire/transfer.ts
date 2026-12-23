import { contactHeight, orbitalRig } from './reel';

// Two simulation ticks per animation unit. Only the visible drawing
// interpolates between samples from the game clock.
export const TICKS_PER_UNIT = 2;
export const CYCLE = 480;
export const HANDOFF = 160;
export const BIN = { x: 115, y: 83 };
export const SPACE_PORT = { x: 245, y: 56 };

export type Activity = 'absent' | 'idle' | 'working';
export function activity(count: number, output: number): Activity {
  return count < 1 ? 'absent' : output > 0 ? 'working' : 'idle';
}

export interface Route {
  harvester: Activity;
  winder: Activity;
  factory: Activity;
  source: boolean;
  matter: boolean;
  wire: boolean;
  orbit: boolean;
  secondHarvester: boolean;
  secondWinder: boolean;
  secondFactory: boolean;
}
export interface Point { x: number; y: number }

function progress(t: number, start: number, end: number) {
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}

export function ease(t: number, start: number, end: number) {
  const u = progress(t, start, end);
  return u * u * (3 - 2 * u);
}

export function between(a: Point, b: Point, u: number): Point {
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}

// In orbit a probe, the drawing head and the press share a rail. A
// missing harvester lets the rollers take matter from the reserve instead.
export function transfer(time: number, route: Route, scale = 1) {
  const t = time % CYCLE;
  const harvesting = route.harvester === 'working';
  const winding = route.winder === 'working';
  const pressing = route.factory === 'working';
  const feedIn = ease(t, 219, 267);
  const wind = ease(t, 209, 281);

  let ore = harvesting ? { x: 45 + 70 * ease(t, 45, 148), y: 56 } : BIN;
  if (winding) {
    ore = between(ore, { x: 137 + 25 * feedIn, y: 56 }, ease(t, 174, 220));
  } else if (harvesting) {
    ore = between(ore, BIN, ease(t, 175, 203));
  }
  const size = winding ? 1 - feedIn : 1 - ease(t, 202, 218);
  const emerging = harvesting ? ease(t, 0, 25) : winding ? ease(t, 91, 125) : 0;
  const core = ease(t, 64, 112);
  // Lift the full reel over the previous lid, then lower it vertically.
  const lift = ease(t, 280, 307) - ease(t, 340, 365);
  const load = { x: 196 + (SPACE_PORT.x - 196) * ease(t, 280, 340), y: SPACE_PORT.y - 12 * lift };
  const changing = winding && t < 365;
  const eject = changing && !pressing ? ease(t, 285, 323) : 0;
  const docked = pressing || (eject < 1 && (route.wire || (winding && !changing)));
  // When using reserves, the recessed cartridge comes up from the port.
  const draining = t < 285 ? 1 - ease(t, 45, 285) : winding ? 0 : ease(t, 314, 365);
  const fill = pressing && t < 365 ? draining : 1;
  const incoming = changing && t >= 285;
  const start = incoming ? load : SPACE_PORT;
  const feed = { x: start.x, y: start.y + contactHeight(orbitalRig, 1, scale) };
  const lead = winding && pressing && t < 285 ? ease(t, 259, 285) : 0;
  const clipTime = (t + CYCLE - 420) % CYCLE;
  const roll = ease(clipTime, 20, 125);
  const exit = progress(clipTime, 248, 325);
  return {
    t, ore, size: size * emerging, load, wind, core, carrying: changing && core > 0, lead,
    feed, docked, fill, eject, incoming,
    press: pressing ? ease(t, 379, 411) - ease(t, 420, 445) : 0,
    clip: pressing && clipTime < 325 ? { x: 289 + 45 * roll + 74 * exit, y: 56, angle: 0 } : null,
  };
}

export type Transfer = ReturnType<typeof transfer>;
