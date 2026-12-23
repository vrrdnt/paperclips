import { fall, landingProgress, PITCH, twinOffset } from '../workshop/clipGeometry';
import { between, ease, HANDOFF, TICKS_PER_UNIT, type Point, type Route } from './transfer';

export const SCALE = .586;
export const BATCH = 1200 / TICKS_PER_UNIT;
export const front = {
  source: { x: 85, y: 201 }, intake: { x: 180, y: 249 },
  spindle: { x: 240, y: 296 }, plant: { x: 193, y: 190 }, rear: false,
};
export const back = {
  source: { x: 158, y: 136 }, intake: { x: 224, y: 124 },
  spindle: { x: 357, y: 151 }, plant: { x: 316, y: 18 }, rear: true,
};
export type Row = typeof front;

export const collectorScale = (row: Row) => row.rear ? 1.19 : 1.27;
export const magnetScale = (row: Row) => row.rear ? 1.22 : 1.25;
const period = BATCH * TICKS_PER_UNIT / 100;
const strokes = 8;
const speed = PITCH * strokes / period;

export function phase(time: number) {
  // Hold the front crew in transit for reduced motion. Offset the second
  // crew by half a shift so the two handoffs are easy to follow.
  return ((time - HANDOFF + BATCH) % BATCH / BATCH + .41) % 1;
}

// Reuse the workshop's two dies, pitch, shadows and drop trajectory.
// The same shaft drives both the press and its receiving slots. Each pair
// reaches a bin 60 local units below the belt before the next pair leaves.
export function pressPose(turn: number) {
  const shaft = turn * 90;
  const offset = twinOffset(shaft);
  const step = offset + PITCH / 2;
  const seconds = step / speed;
  const landing = landingProgress(offset, step, speed, seconds);
  const drop = fall(seconds, speed, true);
  return { offset, shaft, landing, flights: drop.down < 60 ? [{ start: 0, speed, drop }] : [] };
}

function travel(from: Point, to: Point, t: number, clearance: number, returnAt = 1) {
  const advance = ease(t, .126, .44) - ease(t, .62, returnAt - .056);
  const lift = ease(t, .055, .182) - ease(t, .396, .53) + ease(t, .56, .67) - ease(t, returnAt - .12, returnAt);
  const point = between(from, to, advance);
  return { x: point.x, y: point.y - clearance * lift };
}

export function harvest(row: Row, t: number, working: boolean, drawing: boolean) {
  const origin = { x: row.source.x, y: row.source.y - 7 };
  const tray = { x: row.intake.x, y: row.intake.y - 7 };
  const claw = working ? travel(origin, tray, t, 32) : origin;
  const open = working ? ease(t, .5, .54) - ease(t, .94, 1) : 1;
  // Drop the rock into the throat before the molten charge reaches
  // the conduit. A parked winder diverts the delivery to storage.
  const taking = drawing && t >= .53;
  const drop = ease(t, .53, .63);
  const ore = t < .53 ? claw : { x: tray.x, y: tray.y + 11 * drop };
  const size = (working ? ease(t, 0, .025) : taking ? ease(t, .53, .555) : 0) * (1 - drop);
  const heat = drawing ? ease(t, .52, .61) - ease(t, .64, .8) : 0;
  const flow = drawing ? ease(t, .59, .79) : 0;
  return { claw, open, ore, size, taking, drawing, heat, flow };
}

export function deliver(row: Row, t: number, working: boolean, pressing: boolean, stored: boolean) {
  const source = { x: row.spindle.x, y: row.spindle.y - 22 };
  // Local coordinates of the reel on each MegaClipper. The magnet,
  // incoming bobbin and the seated reel meet on the same spindle.
  const dock = { x: row.plant.x + SCALE * 196, y: row.plant.y + SCALE * 195 };
  // The empty carrier returns early. Its magnet engages the lifting core
  // before the drum starts to feed wire onto it.
  const engage = .8;
  const magnet = working ? travel(source, dock, t, row.rear ? 31 : 28, engage) : source;
  const carrying = working && t < .53;
  const winding = working && t >= .645;
  const lift = winding ? 1 - ease(t, .645, .78) : 0;
  const fill = winding ? ease(t, engage, .98) : 0;
  const reel = carrying ? magnet : winding ? source : null;
  const eject = carrying && !pressing ? ease(t, .32, .43) : 0;
  const draining = 1 - ease((t + .47) % 1, .025, .79);
  // Hold the empty top plate at the spindle until the next magnet
  // touches down. Reserve reels rise through the socket when unserved.
  const reserve = !working && t >= .32 && t < .53;
  const stock = pressing ? (reserve ? ease(t, .39, .53) : draining) : 1;
  const seated = pressing || ((stored || (working && !carrying)) && eject < 1);
  const core = { x: dock.x, y: dock.y + 42 * eject };
  // Thread the next reel before the handoff. With an idle press the
  // full reel goes down into storage and the strand stays disconnected.
  const incoming = carrying && t >= .32;
  const lead = pressing && carrying && !incoming ? ease(t, .25, .32) : 0;
  const feed = pressing ? (incoming ? magnet : dock) : null;
  return { magnet, reel, dock, core, seated, stock, feed, lead, incoming, carrying, lift, fill: carrying ? 1 : fill };
}

export function rowState(row: Row, time: number, route: Route) {
  const t = (time + (row.rear ? .5 : 0)) % 1;
  const harvester = route.harvester !== 'absent' && (!row.rear || route.secondHarvester);
  const winder = route.winder !== 'absent' && (!row.rear || route.secondWinder);
  const factory = route.factory !== 'absent' && (!row.rear || route.secondFactory);
  const harvesting = harvester && route.harvester === 'working';
  const winding = winder && route.winder === 'working';
  const pressing = factory && route.factory === 'working';
  // Both rows feed one drawing drum. A single wire drone can use ore
  // from either furnace, and the factories can run on stored reels alone.
  // Stagger the pickups so each crew has clear access to the drum.
  const drawing = route.winder === 'working' && (harvesting || (!row.rear && route.matter));
  const ore = harvest(row, (t + .09) % 1, harvesting, drawing);
  const wire = deliver(row, t, winding, pressing, route.wire && (winder || factory));
  return {
    t, harvester, winder, factory, harvesting, winding, pressing, ore, wire,
    belt: pressing ? pressPose(t * strokes + (row.rear ? .07 : .89)) : null,
  };
}

export type RowState = ReturnType<typeof rowState>;
