import { describe, expect, it } from 'vitest';
import { cruiseSpeed } from '../src/components/fleet/cruise';
import { surveyCoverage, surveyedArea, surveyGrid } from '../src/components/fleet/survey';
import { clipMass, massComparison } from '../src/components/panels/ClipMass';

it('uses familiar comparisons without repeating the units or showing one times an object', () => {
  expect(massComparison(clipMass(250))).toBe('≈ a glass of water');
  expect(massComparison(clipMass(500))).toBe('≈ 2 glasses of water');
  expect(massComparison(clipMass(1.5e6))).toBe('≈ a car');
  expect(massComparison(clipMass(3e6))).toBe('≈ 2 cars');
});

describe('illustrative readings', () => {
  it('expands a fixed discovery map from the first tiny survey to the complete galaxy', () => {
    expect(surveyCoverage(0)).toEqual({ count: 0, radius: 0, complete: false });
    expect(surveyCoverage(3e-24).radius).toBeGreaterThan(0);
    expect(surveyCoverage(1e-10).radius).toBeGreaterThan(surveyCoverage(3e-24).radius);
    const total = surveyCoverage(100).count;
    expect(surveyCoverage(50).count).toBe(total / 2);
    expect(surveyCoverage(99.99).complete).toBe(false);
    expect(surveyCoverage(100).complete).toBe(true);
    expect(surveyedArea(total)).toBe(surveyGrid);
    expect(surveyGrid.startsWith(surveyedArea(total / 2))).toBe(true);
  });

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
