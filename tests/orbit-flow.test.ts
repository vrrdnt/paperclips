import { describe, expect, it } from 'vitest';
import { A } from '../src/game/artifacts';
import {
  advanceOrbit, lineSpeed, orbitDrive, orbitViews, startingPhase, viewTime, type Step,
} from '../src/components/wire/orbitFlow';
import { CYCLE, HANDOFF } from '../src/components/wire/transfer';

const fleet = {
  probeCount: 1, probeSpeed: 1, probeNav: 1, activeArtifacts: [],
  foundMatter: 1, totalMatter: 1e54, harvesterLevel: 1, wireDroneLevel: 1, factoryLevel: 1,
};
const rates = { harvest: 1000, winding: 800, clips: 8 };
const stopped = { harvest: 0, winding: 0, clips: 0 };

describe('orbital fleet and production clocks', () => {
  it('separates explorers from workers and respects effective exploration attributes', () => {
    const single = orbitDrive(fleet, stopped);
    expect(single.formation).toBe(1);
    expect(single.cruise).toBeGreaterThan(0);
    expect(lineSpeed(single, 'live')).toBe(0);
    const large = orbitDrive({ ...fleet, probeCount: 1e20 }, stopped);
    expect(large.formation).toBeGreaterThan(single.formation);
    expect(large.cruise).toBeGreaterThan(single.cruise);
    for (const change of [{ probeCount: .999 }, { probeSpeed: 0 }, { probeNav: 0 }, { foundMatter: 1e54 }]) {
      const drive = orbitDrive({ ...fleet, ...change }, rates);
      expect(drive.cruise).toBe(0);
      expect(lineSpeed(drive, 'live')).toBe(1);
    }
    const equipped = orbitDrive({
      ...fleet, probeSpeed: 0, probeNav: 0, activeArtifacts: [A.ABANDONED_HYPERBOLIC_SOLITON, A.CADASTRAL_MAP],
    }, stopped);
    expect(equipped.cruise).toBeGreaterThan(single.cruise);
  });

  it('samples a bounded formation and larger batches without inventing whole machines', () => {
    let last = 0;
    for (const n of [0, .99, 1, 1.99, 2, 10, 1e4, 1e6, 1e12, 1e30, 1e48]) {
      const drive = orbitDrive({ ...fleet, probeCount: n, harvesterLevel: n, wireDroneLevel: n, factoryLevel: n }, rates);
      expect(drive.formation).toBeLessThanOrEqual(Math.min(12, Math.floor(n)));
      expect(drive.formation).toBeGreaterThanOrEqual(last);
      last = drive.formation;
      const expected = n < 1 ? 0 : n < 2 ? 1 : n < 1e6 ? 2 : 3;
      expect([drive.oreBatch, drive.reelBatch, drive.clipBatch]).toEqual([expected, expected, expected]);
      expect(lineSpeed(drive, 'live') > 0).toBe(n >= 1);
    }
    expect(last).toBe(12);
  });

  it('accelerates with workers and real throughput, capping the fastest complete transfer', () => {
    const small = orbitDrive(fleet, rates);
    const more = orbitDrive({ ...fleet, harvesterLevel: 1e6 }, rates);
    const faster = orbitDrive(fleet, { ...rates, winding: 1e25 });
    expect(lineSpeed(small, 'live')).toBe(1);
    expect(lineSpeed(more, 'pass')).toBeGreaterThan(lineSpeed(small, 'pass'));
    expect(lineSpeed(more, 'wind')).toBe(lineSpeed(small, 'wind'));
    expect(lineSpeed(faster, 'wind')).toBeGreaterThan(lineSpeed(small, 'wind'));
    expect(lineSpeed(faster, 'load')).toBe(lineSpeed(faster, 'wind'));
    expect(lineSpeed(faster, 'press')).toBe(lineSpeed(small, 'press'));
    const scarce = orbitDrive({ ...fleet, factoryLevel: 1e9 }, { ...stopped, clips: .01 });
    expect(lineSpeed(scarce, 'press')).toBeLessThan(1);
    expect(lineSpeed(scarce, 'press')).toBeGreaterThan(0);
    expect(lineSpeed(scarce, 'live')).toBe(lineSpeed(scarce, 'press'));
    const limited = (n: number) => orbitDrive({ ...fleet, factoryLevel: n }, { ...stopped, clips: 5 });
    expect(limited(1e48).pressing).toBe(limited(1).pressing);
    expect(orbitDrive(fleet, { ...rates, clips: Number.NaN }).pressing).toBe(0);
    const max = orbitDrive({ ...fleet, harvesterLevel: 1e48, wireDroneLevel: 1e48, factoryLevel: 1e48 },
      { harvest: 1e96, winding: 1e96, clips: 1e94 });
    expect(lineSpeed(max, 'live')).toBe(3.25);
  });

  it('stops only the affected stage and lets the next stage use its reserves', () => {
    const stored = orbitDrive({ ...fleet, probeCount: 0 }, { ...stopped, clips: 5 });
    expect(lineSpeed(stored, 'pass')).toBe(0);
    expect(lineSpeed(stored, 'wind')).toBe(0);
    expect(lineSpeed(stored, 'load')).toBeGreaterThan(0);
    expect(lineSpeed(stored, 'press')).toBeGreaterThan(0);
    const reserve = orbitDrive(fleet, { ...stopped, winding: 1e9 });
    expect(lineSpeed(reserve, 'pass')).toBe(lineSpeed(reserve, 'wind'));
    expect(lineSpeed(reserve, 'press')).toBe(0);
    for (const step of Object.keys(orbitViews) as Step[]) {
      expect(lineSpeed(orbitDrive(fleet, stopped), step)).toBe(0);
      expect(viewTime(100, step, false)).toBe(viewTime(101, step, false));
    }
  });

  it('applies a new speed from the current position, independently of save age', () => {
    const time = 1e12;
    const initial = { time, work: 155, flight: 21, speed: 1, cruise: 2 };
    const changed = advanceOrbit(initial, time + 5, 3, 0);
    expect(changed).toMatchObject({ work: HANDOFF, flight: 31 });
    const switched = advanceOrbit(changed, time + 5, 2, .5);
    expect(switched).toMatchObject({ work: HANDOFF, flight: 31 });
    const next = advanceOrbit(switched, time + 25, 0, 1);
    expect(next).toMatchObject({ work: HANDOFF + 40, flight: 41 });
    expect(advanceOrbit(next, time + 45, 0, 1)).toMatchObject({ work: HANDOFF + 40, flight: 61 });
  });

  it('opens on the relevant stroke and loops all five views even after a clock reset', () => {
    for (const step of Object.keys(orbitViews) as Step[]) {
      const phase = startingPhase(step, CYCLE * 100 + HANDOFF);
      expect(viewTime(phase, step, true)).toBeLessThan(orbitViews[step].still + (step === 'press' ? CYCLE : 1));
      const positions = new Set<number>();
      for (let t = -CYCLE; t < CYCLE; t += 2) {
        const pose = viewTime(t, step, true);
        positions.add(pose);
      }
      expect(Math.min(...positions)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...positions)).toBeLessThan(CYCLE);
      expect(positions.size).toBeGreaterThan(120);
    }
    expect(viewTime(0, 'live', false)).toBe(HANDOFF);
    expect(viewTime(301, 'wind', true)).toBe(viewTime(0, 'wind', true));
    expect(viewTime(275, 'pass', true)).toBe(viewTime(0, 'pass', true));
  });
});
