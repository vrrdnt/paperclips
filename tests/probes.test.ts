import { describe, expect, it } from 'vitest';
import { A } from '../src/game/artifacts';
import { makeInitialState } from '../src/game/state';
import { hydrateGameState } from '../src/game/hydrate';
import { tick } from '../src/game/loop';
import { increaseProbeTrust, lowerProbeAttr, makeProbe, raiseProbeAttr } from '../src/game/actions';
import { PROBE_ATTRIBUTES, PROBE_BASE_COST, canLaunchProbe, probeLevel, probeUsed, probeTrustCost } from '../src/game/probes';
import { ENGLISH, formatExploration } from '../src/i18n/core';

describe('fleet accounting', () => {
  it('keeps the launch quote and charge aligned at the last representable step below cost', () => {
    for (const balance of [0, PROBE_BASE_COST - 16, PROBE_BASE_COST, PROBE_BASE_COST + 16]) {
      const s = Object.assign(makeInitialState(), { unusedClips: balance });
      const enabled = canLaunchProbe(s);
      makeProbe(s);
      expect(s.probeCount).toBe(enabled ? 1 : 0);
      expect(s.unusedClips).toBe(enabled ? balance - 1e17 : balance);
    }
  });

  it('preserves project timing and never spends artifact points as trust', () => {
    const s = Object.assign(makeInitialState(1), { humanFlag: 0, spaceFlag: 1, probeTrust: 8 });
    s.projectFlags[131] = 1;
    s.activeArtifacts = [A.ABANDONED_HYPERBOLIC_SOLITON, A.CADASTRAL_MAP, A.BATTLE_BEACON, A.GRAPHENE_SHELL, A.LABYRINTH_THREAD];
    for (const key of PROBE_ATTRIBUTES) raiseProbeAttr(s, key);
    expect(probeUsed(s)).toBe(8);
    expect(PROBE_ATTRIBUTES.map(key => probeLevel(s, key))).toEqual([4, 4, 4, 4, 1, 1, 1, 4]);
    raiseProbeAttr(s, 'probeSpeed');
    expect(s.probeSpeed).toBe(1);
    lowerProbeAttr(s, 'probeSpeed');
    lowerProbeAttr(s, 'probeSpeed');
    expect(probeLevel(s, 'probeSpeed')).toBe(3);
    expect(probeUsed(s)).toBe(7);
    const cost = probeTrustCost(s.probeTrust);
    s.yomi = cost;
    increaseProbeTrust(s);
    expect(s.yomi).toBe(0);
    expect(s.probeTrust).toBe(9);
    expect(s.probeTrustUsed).toBe(0);
    tick(s);
    expect(s.probeTrustUsed).toBe(7);
    expect(s.probeTrustCost).toBe(Math.floor(10 ** 1.47 * 500));
    expect(hydrateGameState({ ...s, probeTrustUsed: 45, probeTrustCost: 0 })).toMatchObject({
      probeTrustUsed: s.probeTrustUsed, probeTrustCost: s.probeTrustCost,
    });
  });
});

describe('exploration readings', () => {
  it('keeps small survey gains visible with all the leading zeros', () => {
    expect(formatExploration(3.71036252908e-15)).toBe('0.0000000000000037103625291%');
    expect(formatExploration(3.710362529747e-15)).toBe('0.0000000000000037103625297%');
  });

  it('reserves 0 and 100 for the actual endpoints and localizes decimal separators', () => {
    expect(formatExploration(3.33e-24)).toBe('0.00000000000000000000000333%');
    expect(formatExploration(3.33e-24, { ...ENGLISH, numberLocale: 'de-DE' })).toContain('0,00000000000000000000000333');
    expect(formatExploration(99.99999999999999)).toBe('99.99999999999999%');
    expect(formatExploration(99.9)).toBe('99.9%');
    expect(formatExploration(0)).toBe('0%');
    expect(formatExploration(100)).toBe('100%');
  });
});
