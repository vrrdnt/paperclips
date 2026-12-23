import { describe, expect, it } from 'vitest';
import { contactHeight, orbitalRig, topPose } from '../src/components/wire/reel';
import { activity, BIN, CYCLE, HANDOFF, SPACE_PORT, TICKS_PER_UNIT, transfer, type Route } from '../src/components/wire/transfer';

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
    expect(pickup.ore).toEqual({ x: 45, y: SPACE_PORT.y });
    for (const t of [151, HANDOFF, 174]) {
      const f = transfer(t, running);
      expect(f.ore).toEqual({ x: 115, y: 56 });
      expect(f.size).toBe(1);
    }
  });

  it('feeds matter through the die before releasing the full reel', () => {
    const start = transfer(208, running);
    const drawing = transfer(231, running);
    const done = transfer(281, running);
    expect(start.wind).toBe(0);
    expect(start.size).toBe(1);
    expect(drawing.ore.y).toBe(SPACE_PORT.y);
    expect(drawing.ore.x).toBeGreaterThan(start.ore.x);
    expect(drawing.ore.x).toBeLessThan(done.ore.x);
    expect(drawing.size).toBeGreaterThan(0);
    expect(drawing.size).toBeLessThan(1);
    expect(drawing.wind).toBeGreaterThan(0);
    expect(drawing.wind).toBeLessThan(1);
    expect(done.size).toBe(0);
    expect(done.wind).toBe(1);
  });

  it('connects the incoming wire to the press and releases the reel at the cradle', () => {
    for (const t of [285, 327, 343, 364.99]) {
      const f = transfer(t, running);
      expect(f.carrying).toBe(true);
      expect(f.feed.x).toBe(f.load.x);
      expect(f.feed.y).toBeCloseTo(f.load.y + 10 + 14.5 * .46);
      expect(f.docked).toBe(true);
      expect(f.eject).toBe(0);
      expect(f.fill).toBe(0);
    }
    const lead = transfer(277, running).lead;
    expect(lead).toBeGreaterThan(0);
    expect(lead).toBeLessThan(1);
    const release = transfer(365, running);
    expect(release.carrying).toBe(false);
    expect(release.docked).toBe(true);
    expect(release.load).toEqual(SPACE_PORT);
    const clear = transfer(380, running);
    expect(clear.docked && !clear.carrying).toBe(true);
    expect(release.feed.x).toBe(SPACE_PORT.x);
    expect(release.feed.y).toBeCloseTo(SPACE_PORT.y + 10 + 14.5 * .46);
  });

  it('lowers the spinning top flush and seats the incoming reel on it at every scale', () => {
    for (const scale of [.86, .96, 1.06]) {
      const full = transfer(45, running, scale);
      const partial = transfer(165, running, scale);
      const flat = transfer(285, running, scale);
      expect(partial.fill).toBeCloseTo(.5);
      const cap = (fill: number) => topPose(orbitalRig, fill);
      expect(cap(full.fill).y).toBeLessThan(cap(partial.fill).y);
      expect(cap(partial.fill).y).toBeLessThan(cap(flat.fill).y);
      expect(cap(flat.fill)).toEqual({ y: orbitalRig.base, turn: orbitalRig.index + 720 });
      const contact = contactHeight(orbitalRig, 1, scale);
      expect(partial.feed.y - SPACE_PORT.y).toBeCloseTo(contact);
      let previous = transfer(340, running, scale).load.y;
      expect(previous).toBeLessThan(SPACE_PORT.y);
      for (let t = 341; t <= 365; t++) {
        const f = transfer(t, running, scale);
        expect(f.load.x).toBe(SPACE_PORT.x);
        expect(f.load.y).toBeGreaterThan(previous);
        expect(f.feed.y - f.load.y).toBeCloseTo(contact);
        previous = f.load.y;
      }
      expect(previous).toBe(SPACE_PORT.y);
    }
    const reserve = { ...running, winder: 'absent' as const, wire: true };
    expect(transfer(302, reserve).fill).toBe(0);
    expect(transfer(345, reserve).fill).toBeGreaterThan(0);
    expect(transfer(365, reserve).fill).toBe(1);
  });

  it('stamps after delivery and clears the die before releasing each clip', () => {
    const stamp = transfer(411, running);
    expect(stamp.press).toBe(1);
    expect(stamp.clip).toBeNull();
    expect(transfer(421, running).clip).toEqual({ x: 289, y: 56, angle: 0 });
    expect(transfer(440, running).clip).toEqual({ x: 289, y: 56, angle: 0 });
    expect(transfer(100, running).clip).toEqual({ x: 334, y: 56, angle: 0 });
    expect(transfer(220, running).clip!.x).toBeGreaterThan(334);
    // The trailing edge is off the artboard before recycling the batch.
    expect(transfer(264.99, running).clip!.x - 20).toBeGreaterThan(386);
    expect(transfer(265, running).clip).toBeNull();
    expect(transfer(CYCLE, running)).toEqual(transfer(0, running));
  });

  it('keeps ore and clips on the rail while the reel clears the receiving plate', () => {
    expect(CYCLE * TICKS_PER_UNIT).toBe(960);
    const space = running;
    expect(transfer(HANDOFF, space).ore).toEqual({ x: 115, y: SPACE_PORT.y });
    for (let t = 0; t < CYCLE; t++) {
      const f = transfer(t, space);
      if (f.size > 0) expect(f.ore.y).toBe(SPACE_PORT.y);
      if (f.carrying) {
        expect(f.load.y).toBeLessThanOrEqual(SPACE_PORT.y);
        expect(f.load.y).toBeGreaterThanOrEqual(SPACE_PORT.y - 12);
      }
      if (t >= 112 && t < 365) expect(f.carrying).toBe(true);
      if (f.clip) expect(f.clip).toMatchObject({ y: SPACE_PORT.y, angle: 0 });
    }
    expect(transfer(364.99, space).load.x).toBeCloseTo(SPACE_PORT.x, 4);
    const docked = transfer(365, space);
    expect(docked.load).toEqual(SPACE_PORT);
    expect(docked.carrying).toBe(false);
    expect(docked.docked).toBe(true);
    expect(transfer(220, space).clip!.x).toBeGreaterThan(transfer(100, space).clip!.x);
    expect(transfer(HANDOFF, { ...space, harvester: 'idle', matter: true }).ore).toEqual(BIN);
    expect(transfer(203, { ...space, winder: 'absent' }).ore).toEqual(BIN);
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
