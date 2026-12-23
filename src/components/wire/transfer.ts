import { slope } from '../workshop/clipGeometry';

// Two simulation ticks per animation unit. Only the visible drawing
// interpolates between samples from the game clock.
export const TICKS_PER_UNIT = 2;
export const CYCLE = 480;
export const HANDOFF = 160;
export const ROCK = { x: 34, y: 66 };
export const BIN = { x: 109, y: 73 };
export const SPOOL = { x: 189, y: 89 };
export const SPACE_PORT = { x: 249, y: 78 };
export const DIE = { x: 319, y: 56 };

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

// Lift clear of the socket, brake above the destination and settle
// straight down. Cargo and coupler use the same position throughout.
function ferry(a: Point, b: Point, u: number, rise: number) {
  const position = between(a, b, ease(u, .16, .7));
  const lift = ease(u, 0, .39) - ease(u, .706, 1);
  return { x: position.x, y: position.y - rise * lift };
}

function mine(t: number) {
  if (t < 45) return { ...ROCK, y: ROCK.y - 18 * (1 - ease(t, 0, 35)) };
  if (t < 174) return ferry(ROCK, BIN, (t - 45) / 103, 43);
  return ferry(BIN, { ...ROCK, y: ROCK.y - 18 }, (t - 174) / 250, 52);
}

function shuttle(t: number) {
  if (t >= 280 && t <= 365) return ferry(SPOOL, SPACE_PORT, (t - 280) / 85, 47);
  // Fly back above the deck while the next charge goes through the die.
  const clock = (t + CYCLE - 365) % CYCLE;
  const p = ferry(SPACE_PORT, SPOOL, clock / 270, 54);
  return { x: p.x, y: p.y - 13 * (ease(clock, 155, 270) - ease(clock, 322, 390)) };
}

export function transfer(time: number, route: Route) {
  const t = time % CYCLE;
  const harvesting = route.harvester === 'working';
  const winding = route.winder === 'working';
  const pressing = route.factory === 'working';

  const collector = harvesting ? mine(t) : { x: BIN.x, y: BIN.y - 18 };
  const grapple = harvesting ? ease(t, 22, 39) - ease(t, 153, 169) : 0;
  const feedIn = ease(t, 219, 267);
  const start = harvesting && t < 148 ? (t < 45 ? ROCK : collector) : BIN;
  const ore = winding ? between(start, { x: 137 + 25 * feedIn, y: 61 }, ease(t, 174, 220)) : start;
  const size = winding ? 1 - feedIn : 1 - ease(t, 184, 209);
  const emerging = harvesting ? ease(t, 0, 25) : winding ? ease(t, 91, 125) : 0;

  const wind = ease(t, 209, 255);
  const core = ease(t, 64, 112);
  const extend = ease(t, 196, 209);
  const takeUp = ease(t, 255, 273);
  const close = ease(t, 273, 280);
  const magnet = winding ? shuttle(t) : { x: SPOOL.x, y: SPOOL.y - 15 };
  const load = t < 280 ? SPOOL : t <= 365 ? magnet : SPACE_PORT;
  const carrying = winding && t < 365 && core > 0;
  const eject = winding && !pressing && t < 365 ? ease(t, 285, 323) : 0;
  const docked = pressing || (eject < 1 && (route.wire || (winding && t >= 365)));
  const reserve = !winding && t >= 285 && t < 365;
  const draining = 1 - Math.min(1, Math.max(0, (t - 45) / 240));
  const fill = !pressing || t >= 365 ? 1 : reserve ? ease(t, 314, 365) : draining;
  const offset = t < 365 ? -ease(t, 263, 318) : .75 * (1 - ease(t, 365, 396));
  const feedOffset = pressing && offset > -1 ? offset : null;

  const clipTime = (t + CYCLE - 420) % CYCLE;
  // Accelerate along the electromagnetic rails, then coast after launch.
  const glide = Math.max(0, clipTime - 20);
  const run = .82 * (glide < 197 ? glide * glide / (2 * 197) : glide - 197 / 2);
  return {
    t, collector, grapple, ore, size: size * emerging, magnet, load, wind, core, extend, takeUp, close,
    carrying, feedOffset, docked, fill, eject,
    press: pressing ? ease(t, 379, 411) - ease(t, 420, 445) : 0,
    clip: pressing && clipTime < 325 ? { x: DIE.x + run, y: DIE.y + slope * run } : null,
  };
}

export type Transfer = ReturnType<typeof transfer>;
