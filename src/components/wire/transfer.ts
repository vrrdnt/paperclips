// Two 10 ms simulation ticks per animation unit, or 9.6 s per batch.
// A shared clock keeps both grippers on the same load during the handoff.
export const TICKS_PER_UNIT = 2;
export const CYCLE = 480;
export const HANDOFF = 160;
export const DOCK = { x: 230, y: 82 };
export const BIN = { x: 115, y: 83 };
export const SPACE_PORT = { x: 245, y: 56 };
const harvester = { x: 65, y: 24 };
const winder = { x: 174, y: 24 };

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
}
export interface Point { x: number; y: number }

function progress(t: number, start: number, end: number) {
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}

function ease(t: number, start: number, end: number) {
  const u = progress(t, start, end);
  return u * u * (3 - 2 * u);
}

function between(a: Point, b: Point, u: number): Point {
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}

// With an empty tray both drones can still work on this tick's delivery.
// With no harvester, the wire drone reaches down to the matter reserve.
export function transfer(ticks: number, route: Route) {
  const t = ticks % CYCLE;
  const harvesting = route.harvester === 'working';
  const winding = route.winder === 'working';
  const pressing = route.factory === 'working';
  const meet = harvesting ? { x: 115, y: 56 } : BIN;
  const draw = ease(t, 174, 220);
  const wind = ease(t, 209, 281);
  const feedIn = ease(t, 219, 267);
  const delivery = ease(t, 280, 343);
  const lower = ease(t, 327, 365);

  // The airframes hold position. On the surface the tool head lifts the
  // load clear of the rocks first. In orbit everything runs on one axis.
  let ore = harvesting ? {
    x: 45 + (meet.x - 45) * ease(t, route.orbit ? 45 : 78, 148),
    y: route.orbit ? 56 : 82 - 26 * ease(t, 50, 99),
  } : BIN;
  if (winding) {
    ore = between(ore, { x: 148 + 14 * feedIn, y: route.orbit ? 56 : winder.y + 26 }, draw);
  } else if (harvesting) {
    ore = between(ore, BIN, route.orbit ? ease(t, 175, 203) : progress(t, 175, 203) ** 2);
  }

  const retract = ease(t, 175, 211);
  const taking = ease(t, 102, 151) - ease(t, 247, 282);
  // Roll the wire drone's wrist over the rock to leave its right edge
  // against the intake rollers while the strand is drawn out.
  const tilt = winding ? ease(t, 174, 214) - ease(t, 248, 275) : 0;
  const angle = tilt * Math.PI / 2;
  const leftGrip = between({ x: harvester.x - 10, y: harvester.y + 28 },
    { x: ore.x - 10, y: ore.y }, harvesting ? ease(t, 3, 36) * (1 - retract) : 0);
  const reach = 10 - 6 * feedIn;
  const rightGrip = between({ x: winder.x - 22, y: winder.y + 24 },
    { x: ore.x + reach * Math.cos(angle), y: ore.y - reach * Math.sin(angle) }, winding ? taking : 0);
  const size = winding ? 1 - feedIn : 1 - ease(t, 202, 218);
  const emerging = harvesting ? ease(t, 0, 25) : winding ? ease(t, 91, 125) : 0;
  // The bare core comes down from behind the hull. After the reel
  // reaches the dock only the empty fork returns to the drone.
  const liftCore = ease(t, 64, 112);
  const dock = route.orbit ? SPACE_PORT : DOCK;
  const load = route.orbit ? { x: 196 + (dock.x - 196) * ease(t, 280, 365), y: 56 }
    : { x: winder.x + 12 + (dock.x - winder.x - 12) * delivery,
        y: winder.y + 34 * liftCore + 24 * lower };
  const fork = {
    x: load.x - (dock.x - winder.x - 12) * ease(t, 390, 440),
    y: Math.max(58, load.y - 24 * ease(t, 365, 390)),
  };
  // Feed the press from the arriving reel as the spent hub drops into
  // the cradle. The winch lets go exactly at the fixed axle height.
  const changing = winding && t < 365;
  const eject = changing ? ease(t, 285, 323) : 0;
  const fill = changing && pressing ? 1 - ease(t, 165, 285) : 1;
  const docked = eject < 1 && (route.wire || pressing || (winding && !changing));
  const feed = changing && t >= 285 ? { x: load.x, y: load.y - 9 }
    : { x: dock.x, y: dock.y - 3 - 6 * fill };
  const lead = winding && pressing && t < 285 ? ease(t, 259, 285) : 0;
  const clipTime = (t + CYCLE - 420) % CYCLE;
  const roll = ease(clipTime, 20, 125);
  const exit = progress(clipTime, 248, 325);
  return {
    t, harvester, winder, leftGrip, rightGrip, tilt, ore, size: size * emerging,
    load, wind, core: liftCore, carrying: changing && liftCore > 0, lead,
    fork: !route.orbit && winding ? fork : null,
    feed, docked, fill, dockY: dock.y + 26 * eject, eject,
    press: pressing ? ease(t, 379, 411) - ease(t, 420, 445) : 0,
    clip: pressing && clipTime < 325
      ? route.orbit
        ? { x: 289 + 45 * roll + 42 * exit, y: 56, angle: 0 }
        : { x: 287 + 50 * roll + 35 * exit, y: 77 + 50 * exit ** 2, angle: 74 * exit ** 2 }
      : null,
  };
}

export type Transfer = ReturnType<typeof transfer>;
