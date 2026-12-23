import { describe, expect, it } from 'vitest';
import { fall, handoff, PITCH, pressLift } from '../src/components/workshop/clipGeometry';
import { topPose, yardRig } from '../src/components/wire/reel';
import { HANDOFF, TICKS_PER_UNIT, type Route } from '../src/components/wire/transfer';
import { back, BATCH, collectorScale, deliver, front, harvest, magnetScale, phase, pressPose, rowState } from '../src/components/wire/yard';

const full: Route = {
  harvester: 'working', winder: 'working', factory: 'working',
  source: true, matter: false, wire: false, orbit: false,
  secondHarvester: true, secondWinder: true, secondFactory: true,
};

describe.each([front, back])('yard crew at $source', row => {
  it('drops the ore into the furnace before the molten charge moves down the pipe', () => {
    const pickup = harvest(row, .05, true, true);
    expect(pickup.ore).toEqual({ x: row.source.x, y: row.source.y - 7 });
    expect(pickup.open).toBe(0);
    for (let i = 5; i <= 52; i++) {
      const f = harvest(row, i / 100, true, true);
      expect(f.ore).toEqual(f.claw);
      expect(f.size).toBe(1);
    }
    const dock = harvest(row, .53, true, true);
    expect(dock.ore).toEqual({ x: row.intake.x, y: row.intake.y - 7 });
    expect(dock.ore).toEqual(dock.claw);
    expect(harvest(row, .56, true, true).open).toBe(1);
    const feeding = harvest(row, .59, true, true);
    expect(feeding.ore.x).toBe(dock.ore.x);
    expect(feeding.ore.y).toBeGreaterThan(dock.ore.y);
    expect(feeding.size).toBeGreaterThan(0);
    expect(feeding.size).toBeLessThan(1);
    expect(feeding.heat).toBeGreaterThan(0);
    expect(feeding.flow).toBe(0);
    const outlet = harvest(row, .7, true, true);
    expect(outlet.size).toBe(0);
    expect(outlet.flow).toBeGreaterThan(0);
    expect(outlet.flow).toBeLessThan(1);
    expect(harvest(row, .79, true, true).flow).toBe(1);
    expect(harvest(row, .7, true, false)).toMatchObject({ size: 0, heat: 0, flow: 0 });
  });

  it('keeps the guide threaded until the tail winds flat across the shift boundary', () => {
    const at = (t: number) => deliver(row, t, true, true, false);
    expect(at(.78).threading).toBe(false);
    expect(at(.8).extend).toBeCloseTo(.5);
    expect(at(.82).extend).toBe(1);
    expect(at(.93).cut).toBe(0);
    expect(at(.955).cut).toBe(1);
    expect(at(.955).takeUp).toBe(0);
    expect(at(.965).cut).toBe(1);
    expect(at(.99).cut).toBe(0);
    expect(deliver(row, .955, false, true, true).cut).toBe(0);
    expect(at(.97).takeUp).toBeGreaterThan(0);
    expect(at(.97).threading).toBe(true);
    const start = at(0);
    expect(at(.99999).takeUp).toBeCloseTo(start.takeUp, 3);
    expect(start.threading).toBe(true);
    expect(start.turn).toBeCloseTo(at(.99999).turn, 1);
    expect(at(.02).turn).toBeGreaterThan(start.turn);
    expect(at(.025).takeUp).toBeCloseTo(1);
    expect(at(.05).threading).toBe(false);
    expect(at(.05).turn % 360).toBeCloseTo(20);
    expect(at(.05).magnet).toEqual(at(.96).magnet);
  });

  it('winds on a fixed axle, carries the same reel across the cycle boundary and threads it only after landing', () => {
    const at = (t: number) => deliver(row, t, true, true, false);
    const start = at(.65), filling = at(.84), done = at(.98);
    expect(start.reel).toEqual({ x: row.spindle.x, y: row.spindle.y - 22 });
    expect(start.fill).toBe(0);
    expect(start.lift).toBeGreaterThan(.9);
    expect(at(.78).lift).toBe(0);
    for (let i = 800; i < 1000; i++) {
      const frame = at(i / 1000);
      expect(frame.magnet).toEqual(frame.reel);
      expect(frame.lift).toBe(0);
    }
    expect(filling.fill).toBeGreaterThan(0);
    expect(filling.fill).toBeLessThan(1);
    expect(filling.reel).toEqual(start.reel);
    expect(done.fill).toBe(1);
    expect(done.reel).toEqual(at(0).reel);
    expect(at(0).magnet).toEqual(done.reel);
    for (let i = 0; i < 530; i++) {
      const f = at(i / 1000);
      expect(f.carrying).toBe(true);
      expect(f.reel).toEqual(f.magnet);
      if (i < 350) expect(f.feedOffset).toBe(0);
      if (i >= 470) expect(f.feedOffset).toBeNull();
    }
    expect(at(.35).stock).toBeGreaterThan(0);
    expect(at(.39).feedOffset).toBeLessThan(0);
    expect(at(.4).stock).toBeCloseTo(0);
    expect(at(.41).feedOffset).toBeLessThan(at(.39).feedOffset!);
    // The former lid remains in the socket as the next reel lands.
    let previous = topPose(yardRig, 1);
    for (let i = 540; i <= 1529; i += 5) {
      const f = at(i % 1000 / 1000);
      const cap = topPose(yardRig, f.stock);
      expect(f.seated).toBe(true);
      expect(f.core).toEqual(f.dock);
      expect(cap.y).toBeGreaterThanOrEqual(previous.y);
      expect(cap.turn).toBeGreaterThanOrEqual(previous.turn);
      previous = cap;
    }
    expect(previous.y).toBe(yardRig.base);
    expect(previous.turn % 360).toBe(yardRig.index);
    expect(at(.43).magnet.y).toBeLessThan(start.dock.y);
    expect(at(.44).magnet.x).toBeCloseTo(start.dock.x);
    expect(at(.44).magnet.y).toBeLessThan(start.dock.y);
    const release = at(.53);
    expect(release.magnet).toEqual(release.dock);
    expect(release.carrying).toBe(false);
    expect(release.reel).toBeNull();
    expect(release.seated).toBe(true);
    expect(release.stock).toBe(1);
    expect(release.feedOffset).toBeCloseTo(.8);
    expect(at(.57).feedOffset).toBeGreaterThan(0);
    expect(at(.57).feedOffset).toBeLessThan(release.feedOffset!);
    expect(at(.6).feedOffset).toBe(0);
    expect(at(.62).magnet.y).toBeLessThan(release.dock.y);
    expect(at(.62).seated).toBe(true);
  });
});

it('keeps every pair of airframes clear for a complete twelve-second shift', () => {
  const ticks = BATCH * TICKS_PER_UNIT;
  expect(ticks).toBe(1200);
  expect(phase(HANDOFF)).toBe(phase(HANDOFF + BATCH));
  // Each 78-unit wingspan scales up to 99. The projection of the rotors
  // and chassis is just under 22 units tall at this scale.
  let clearance = Infinity;
  for (let tick = 0; tick < ticks; tick++) {
    const t = phase(tick / TICKS_PER_UNIT);
    const craft = [front, back].flatMap(row => {
      const { ore: { claw }, wire: { magnet } } = rowState(row, t, full);
      return [{ x: claw.x, y: claw.y - collectorScale(row) * 35 },
        { x: magnet.x, y: magnet.y - 23 - magnetScale(row) * 27 }];
    });
    for (const [i, a] of craft.entries()) for (const b of craft.slice(i + 1)) {
      clearance = Math.min(clearance, Math.max(Math.abs(a.x - b.x) / 99, Math.abs(a.y - b.y) / 22));
    }
  }
  expect(clearance).toBeGreaterThan(1);
});

it('matches the press, belt, free fall and tray to one shaft at arbitrary sample times', () => {
  const stamp = pressPose(.5);
  expect(pressLift(stamp.shaft)).toBe(0);
  expect(handoff(stamp.offset, stamp.landing)).toEqual({ x: -14, pitch: 0, down: -14 });
  expect(stamp.flights[0].drop).toEqual(fall(0, PITCH / 1.5, true));
  const moving = pressPose(.8);
  expect(moving.offset).toBeCloseTo(-.2 * PITCH);
  expect(moving.landing).toBeGreaterThan(0);
  expect(moving.landing).toBeLessThan(1);
  const drop = pressPose(.75).flights[0].drop;
  expect(drop.x).toBeGreaterThan(0);
  expect(drop.down).toBeGreaterThan(4);
  expect(drop.pitch).toBeGreaterThan(0);
  expect(pressPose(.85).flights).toHaveLength(0);
  expect(pressPose(.95).landing).toBeUndefined();
  expect(pressPose(1.75).flights).toEqual(pressPose(.75).flights);
});

it('independently routes reserves, omits unbuilt equipment and parks idle tools', () => {
  const solo = { ...full, secondHarvester: false, secondWinder: false, secondFactory: false };
  expect(rowState(back, .2, solo)).toMatchObject({ harvester: false, winder: false, factory: false, belt: null });
  const fromBin = rowState(front, .51, { ...solo, harvester: 'idle', matter: true, source: false });
  expect(fromBin.ore.taking).toBe(true);
  expect(fromBin.ore.ore.x).toBe(front.intake.x);
  expect(fromBin.ore.ore.y).toBeGreaterThan(front.intake.y - 7);
  expect(fromBin.ore.size).toBeGreaterThan(0);
  expect(fromBin.ore.heat).toBeGreaterThan(0);
  const fromSpool = rowState(front, .1, { ...solo, harvester: 'absent', winder: 'idle', wire: true });
  expect(fromSpool.wire.seated).toBe(true);
  expect(fromSpool.wire.carrying).toBe(false);
  expect(fromSpool.wire.feedOffset).toBe(0);
  expect(fromSpool.belt).not.toBeNull();
  const stock = (t: number) => deliver(front, t, false, true, true).stock;
  expect(stock(.4)).toBeCloseTo(0);
  expect(stock(.46)).toBeGreaterThan(0);
  expect(stock(.46)).toBeLessThan(1);
  expect(stock(.53)).toBe(1);
  const holding = deliver(front, .4, true, false, true);
  expect(holding.stock).toBe(1);
  expect(holding.core.y).toBeGreaterThan(holding.dock.y);
  const store = rowState(front, .56, { ...full, factory: 'absent' });
  expect(store.wire.seated).toBe(true);
  expect(store.wire.feedOffset).toBeNull();
  expect(store.belt).toBeNull();
  const idle: Route = { ...solo, harvester: 'idle', winder: 'idle', factory: 'idle' };
  const parked = rowState(front, .4, idle);
  expect(parked.wire.seated).toBe(false);
  expect(parked.ore.size).toBe(0);
  expect(parked.ore.claw).toEqual(rowState(front, .8, idle).ore.claw);
  expect(parked.wire.magnet).toEqual(rowState(front, .8, idle).wire.magnet);
  expect(parked.belt).toBeNull();
});
