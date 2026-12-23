import { describe, expect, it } from 'vitest';
import { orbitalRig, socket, tangent, topPose } from '../src/components/wire/reel';
import {
  activity, BIN, CYCLE, DIE, HANDOFF, ROCK, SPACE_PORT, SPOOL, TICKS_PER_UNIT, transfer, type Route,
} from '../src/components/wire/transfer';

const running: Route = {
  harvester: 'working', winder: 'working', factory: 'working',
  source: true, matter: false, wire: false, orbit: true,
  secondHarvester: false, secondWinder: false, secondFactory: false,
};

describe('orbital handoffs', () => {
  it('waits for a complete machine and a positive output at that stage', () => {
    expect(activity(.999, 0)).toBe('absent');
    expect(activity(1, 0)).toBe('idle');
    expect(activity(1, .0001)).toBe('working');
  });

  it('brings a single piece of matter from the asteroid to the drawing rollers', () => {
    const pickup = transfer(45, running);
    expect(pickup.ore).toEqual(ROCK);
    for (const t of [151, HANDOFF, 174]) {
      const f = transfer(t, running);
      expect(f.ore).toEqual(BIN);
      expect(f.size).toBe(1);
    }
  });

  it('feeds matter through the die before releasing the full reel', () => {
    const start = transfer(208, running);
    const drawing = transfer(231, running);
    const done = transfer(281, running);
    expect(start.wind).toBe(0);
    expect(start.size).toBe(1);
    expect(drawing.ore.y).toBe(61);
    expect(drawing.ore.x).toBeGreaterThan(start.ore.x);
    expect(drawing.ore.x).toBeLessThan(done.ore.x);
    expect(drawing.size).toBeGreaterThan(0);
    expect(drawing.size).toBeLessThan(1);
    expect(drawing.wind).toBeGreaterThan(0);
    expect(drawing.wind).toBeLessThan(1);
    expect(done.size).toBe(0);
    expect(done.wind).toBe(1);
  });

  it('winds the free end onto the reel before lifting and travels with the magnet', () => {
    expect(transfer(255, running)).toMatchObject({ wind: 1, takeUp: 0, close: 0, load: SPOOL });
    expect(transfer(264, running).takeUp).toBeCloseTo(.5);
    expect(transfer(273, running)).toMatchObject({ takeUp: 1, close: 0, load: SPOOL });
    expect(transfer(276.5, running).close).toBeCloseTo(.5);
    expect(transfer(280, running)).toMatchObject({ close: 1, load: SPOOL });
    for (let t = 280; t < 365; t++) {
      const f = transfer(t, running);
      expect(f.load).toEqual(f.magnet);
      expect(f.carrying && f.docked).toBe(true);
      expect(f.eject).toBe(0);
      if (t >= 285) expect(f.fill).toBe(0);
      if (t <= 293) expect(f.load.x).toBe(SPOOL.x);
      if (t >= 340) {
        expect(f.load.x).toBe(SPACE_PORT.x);
        expect(transfer(t + 1, running).load.y).toBeGreaterThan(f.load.y);
      }
    }
    expect(transfer(340, running).load.y).toBe(SPACE_PORT.y - 47);
    expect(transfer(364.99, running).load.y).toBeCloseTo(SPACE_PORT.y, 4);
    expect(transfer(365, running)).toMatchObject({ carrying: false, docked: true, load: SPACE_PORT, fill: 1 });
  });

  it('draws the last turn into the press and only threads a replacement once seated', () => {
    expect(transfer(263, running).feedOffset).toBeCloseTo(0);
    expect(transfer(290.5, running).feedOffset).toBeCloseTo(-.5);
    for (let t = 318; t < 365; t++) expect(transfer(t, running).feedOffset).toBeNull();
    expect(transfer(365, running).feedOffset).toBe(.75);
    expect(transfer(380.5, running).feedOffset).toBeCloseTo(.375);
    expect(transfer(396, running).feedOffset).toBe(0);
    expect(transfer(400, { ...running, factory: 'idle' }).feedOffset).toBeNull();
  });

  it('lowers the spinning lid flush and keeps the bottom strand tangent at every batch size', () => {
    const full = transfer(45, running), partial = transfer(165, running), flat = transfer(285, running);
    expect(partial.fill).toBeCloseTo(.5);
    const cap = (fill: number) => topPose(orbitalRig, fill);
    expect(cap(full.fill).y).toBeLessThan(cap(partial.fill).y);
    expect(cap(partial.fill).y).toBeLessThan(cap(flat.fill).y);
    expect(cap(flat.fill)).toEqual({ y: orbitalRig.base, turn: orbitalRig.index + 720 });
    for (const scale of [.86, .96, 1.06]) {
      const y = SPACE_PORT.y + socket * (1 - scale) + orbitalRig.bottom * scale;
      const r = orbitalRig.full * scale;
      const inlet = { x: 297, y: 60, r: 0 };
      const { from, to } = tangent({ x: SPACE_PORT.x, y, r }, inlet);
      const dx = from.x - SPACE_PORT.x, dy = (from.y - y) / .46;
      expect(Math.hypot(dx, dy)).toBeCloseTo(r);
      expect(dx * (to.x - from.x) + dy * (to.y - from.y) / .46).toBeCloseTo(0);
      expect(to).toEqual({ x: inlet.x, y: inlet.y });
    }
    const reserve: Route = { ...running, winder: 'absent', wire: true };
    expect(transfer(302, reserve).fill).toBe(0);
    expect(transfer(345, reserve).fill).toBeGreaterThan(0);
    expect(transfer(365, reserve).fill).toBe(1);
  });

  it('stamps after delivery and accelerates the batch along the launch rails', () => {
    const stamp = transfer(411, running);
    expect(stamp.press).toBe(1);
    expect(stamp.clip).toBeNull();
    expect(transfer(421, running).clip).toEqual(DIE);
    expect(transfer(440, running).clip).toEqual(DIE);
    const step = (t: number) => transfer(t + 1, running).clip!.x - transfer(t, running).clip!.x;
    expect(step(50)).toBeGreaterThan(step(441));
    expect(step(100)).toBeGreaterThan(step(50));
    expect(step(220)).toBeCloseTo(step(180));
    // Even the third clip has cleared the edge before the batch recycles.
    expect(transfer(264.99, running).clip!.x - 34 - 20).toBeGreaterThan(433);
    expect(transfer(265, running).clip).toBeNull();
    expect(transfer(CYCLE, running)).toEqual(transfer(0, running));
  });

  it('keeps cargo attached and the two flight paths clear through a complete orbit', () => {
    expect(CYCLE * TICKS_PER_UNIT).toBe(960);
    expect(transfer(117.5, running).ore.y).toBe(BIN.y - 43);
    for (let t = 0; t < CYCLE; t++) {
      const f = transfer(t, running);
      expect(f.magnet.x - f.collector.x).toBeGreaterThanOrEqual(80);
      if (t >= 45 && t <= 148) {
        expect(f.ore).toEqual(f.collector);
        expect(f.grapple).toBe(1);
      }
      if (t >= 112 && t < 365) expect(f.carrying).toBe(true);
      if (f.clip) expect(f.clip.y).toBeCloseTo(DIE.y + .46 * (f.clip.x - DIE.x));
    }
  });

  it('stores excess matter and can resume independently from either reserve', () => {
    const collecting: Route = { ...running, winder: 'absent', factory: 'absent' };
    const deposit = transfer(203, collecting);
    expect(deposit.ore).toEqual(BIN);
    expect(deposit.carrying || deposit.docked).toBe(false);
    expect(deposit.clip).toBeNull();
    const pickup = transfer(HANDOFF, { ...running, harvester: 'idle', source: false, matter: true });
    expect(pickup.ore).toEqual(BIN);
    expect(pickup.size).toBe(1);
    const draw = transfer(208, { ...running, harvester: 'idle', source: false, matter: true });
    expect(draw.ore.x).toBeGreaterThan(BIN.x);
    expect(draw.ore.y).toBeLessThan(BIN.y);
    const stored = transfer(HANDOFF, { ...running, harvester: 'absent', winder: 'idle', wire: true });
    expect(stored.size).toBe(0);
    expect(stored.carrying).toBe(false);
    expect(stored.docked).toBe(true);
    expect(stored.clip).not.toBeNull();
    const stopped = transfer(HANDOFF, { ...running, harvester: 'idle', winder: 'idle', factory: 'idle' });
    expect(stopped.docked).toBe(false);
    expect(stopped.clip).toBeNull();
  });
});
