// One illustrative consignment, driven by the simulation's 10 ms ticks.
// A shared clock keeps both grippers on the same load during the handoff.
export const CYCLE = 480;
export const HANDOFF = 160;
export const DOCK = { x: 230, y: 82 };
export const BIN = { x: 115, y: 83 };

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
  const lift = ease(t, 50, 96);
  const outward = ease(t, 77, 142);
  const back = ease(t, 195, 290);
  const dig = ease(t, 0, 36) - lift;
  const harvester = harvesting ? {
    x: 45 + 36 * (outward - back),
    y: 30 + 19 * dig - 7 * (lift - back),
  } : { x: 45, y: 41 };
  const draw = ease(t, 174, 220);
  const wind = ease(t, 209, 281);
  const feedIn = ease(t, 219, 267);
  const delivery = ease(t, 280, 343);
  const returnTrip = ease(t, 385, 469);
  const lower = ease(t, 327, 365);
  const winder = winding ? {
    x: 161 + 15 * draw + 42 * delivery - 57 * returnTrip,
    y: 25 - 4 * (draw - returnTrip) + 8 * (lower - returnTrip),
  } : { x: 171, y: 36 };

  const rock = { x: 45, y: 82 };
  let ore: Point = rock;
  if (harvesting && t >= 45) {
    const carry = { x: harvester.x, y: harvester.y + 33 };
    ore = between(carry, meet, ease(t, 98, 148));
  } else if (!harvesting) ore = BIN;
  if (winding) {
    ore = between(ore, { x: winder.x - 26 + 14 * feedIn, y: winder.y + 26 }, draw);
  } else if (harvesting) {
    // Release into the tray. The drop accelerates until the ore lands.
    ore = between(ore, BIN, progress(t, 175, 203) ** 2);
  }

  const retract = ease(t, 175, 211);
  const taking = ease(t, 102, 151) - ease(t, 247, 282);
  // Roll the wire drone's wrist over the rock to leave its right edge
  // against the intake rollers while the strand is drawn out.
  const tilt = winding ? ease(t, 174, 214) - ease(t, 248, 275) : 0;
  const angle = tilt * Math.PI / 2;
  const leftGrip = between({ x: harvester.x + 10, y: harvester.y + 27 },
    { x: ore.x - 10, y: ore.y }, harvesting ? ease(t, 3, 36) * (1 - retract) : 0);
  const reach = 10 - 6 * feedIn;
  const rightGrip = between({ x: winder.x - 22, y: winder.y + 24 },
    { x: ore.x + reach * Math.cos(angle), y: ore.y - reach * Math.sin(angle) }, winding ? taking : 0);
  const size = winding ? 1 - feedIn : 1 - ease(t, 202, 218);
  const oreVisible = harvesting || (winding && t >= 103);
  // The bare core comes down from behind the hull. After the reel
  // reaches the dock only the empty fork returns to the drone.
  const liftCore = ease(t, 64, 112);
  const load = between({ x: winder.x + 12 * liftCore, y: winder.y + 34 * liftCore }, DOCK, lower);
  const fork = between(load, { x: winder.x + 12, y: winder.y + 19 }, ease(t, 365, 391));
  // Feed the press from the arriving reel as the spent hub drops into
  // the cradle. The winch lets go exactly at the fixed axle height.
  const changing = winding && t < 365;
  const eject = changing ? ease(t, 285, 323) : 0;
  const fill = changing && pressing ? 1 - ease(t, 165, 285) : 1;
  const docked = eject < 1 && (route.wire || pressing || (winding && !changing));
  const feed = changing && t >= 285 ? { x: load.x, y: load.y - 9 }
    : { x: DOCK.x, y: DOCK.y - 3 - 6 * fill };
  const lead = winding && pressing && t < 285 ? ease(t, 259, 285) : 0;
  const clipTime = (t + CYCLE - 420) % CYCLE;
  const roll = ease(clipTime, 20, 125);
  const exit = progress(clipTime, 248, 325);
  return {
    t, harvester, winder, leftGrip, rightGrip, tilt, ore, size: oreVisible ? size : 0,
    load, wind, carrying: changing && liftCore > 0, lead,
    fork: winding && load.y >= winder.y + 21 && t < 391 ? fork : null,
    feed, docked, fill, dockY: DOCK.y + 26 * eject,
    press: pressing ? ease(t, 379, 411) - ease(t, 420, 445) : 0,
    clip: pressing && clipTime < 325
      ? { x: 287 + 50 * roll + 35 * exit, y: 77 + 50 * exit ** 2, angle: 74 * exit ** 2 }
      : null,
  };
}

export type Transfer = ReturnType<typeof transfer>;
