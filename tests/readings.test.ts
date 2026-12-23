import { describe, expect, it } from 'vitest';
import { cruiseSpeed } from '../src/components/fleet/cruise';
import { clipMass } from '../src/components/panels/ClipMass';

describe('illustrative readings', () => {
  it('rescales mass at familiar thresholds without rounding the total first', () => {
    expect(clipMass(0).mass).toBe(0);
    expect(clipMass(5)).toMatchObject({ mass: 5, unit: 'g', object: 'nickel', multiple: 1 });
    expect(clipMass(1000)).toMatchObject({ mass: 1, unit: 'kg', object: 'liter' });
    expect(clipMass(4.196e8)).toMatchObject({ mass: 419.6, unit: 't', object: 'iss', multiple: 1 });
    expect(clipMass(5.97e27)).toMatchObject({ object: 'earth', multiple: 1 });
    expect(clipMass(1.99e33)).toMatchObject({ object: 'sun', multiple: 1 });
    expect(clipMass(3e54).object).toBe('galaxy');
    expect(Number.isFinite(clipMass(Number.MAX_VALUE).multiple)).toBe(true);
  });

  it('requires a flying survey fleet and accelerates from local to intergalactic speeds', () => {
    expect(cruiseSpeed(0, 1, 1, 1)).toBe(0);
    expect(cruiseSpeed(1, 0, 1, 1)).toBe(0);
    expect(cruiseSpeed(1, 1, 0, 1)).toBe(0);
    const speeds = [0, 3e-24, 1e-12, 1, 20, 90, 100].map(n => cruiseSpeed(1, 1, 1, n));
    expect(speeds[0]).toBeLessThan(1);
    expect(speeds.slice(1).every((v, i) => v > speeds[i])).toBe(true);
    expect(speeds[6]).toBeCloseTo(20000);
    expect(cruiseSpeed(1, 4, 1, 100)).toBeCloseTo(40000);
  });
});
