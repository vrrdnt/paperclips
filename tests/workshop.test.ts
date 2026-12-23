import { expect, test } from 'vitest';
import { gearFor, machine } from '../src/components/workshop/machine';
import { buyWire, clipClick, makeClipper, makeMegaClipper, toggleWireBuyer } from '../src/game/actions';
import { A } from '../src/game/artifacts';
import { autoClipperOutput, megaClipperOutput, produceClips } from '../src/game/production';
import { purchaseProject } from '../src/game/projects';
import { makeInitialState } from '../src/game/state';

function workshop() {
  return {
    ...makeInitialState(17), funds: 1e8, wireCost: 125, wirePurchase: 15, projectsFlag: 1,
    memory: 200, operations: 200_000, standardOps: 200_000, projectFlags: { 15: 1 },
  };
}

test('the bending guide and drive train are independent upgrades', () => {
  const s = workshop();
  clipClick(s);
  expect(machine(s, false)).toMatchObject({ auto: 0, angle: 10, clips: 1 });
  expect(purchaseProject(s, 16)).toBe(true);
  makeClipper(s);
  expect(machine(s, false)).toMatchObject({ diagrams: true, autoStage: 0, auto: 1 });
  for (const [i, id] of [1, 4, 5].entries()) {
    expect(purchaseProject(s, id)).toBe(true);
    expect(machine(s, true)).toMatchObject({ diagrams: true, autoStage: i + 1, angle: 0 });
  }
});

test('the reel tracks stock and paid upgrades even with early quantum foam', () => {
  const s = workshop();
  expect(machine(s, false)).toMatchObject({ turns: 20, extrusion: 0, buyer: 'absent' });
  for (const id of [1001, 10, 9, 26]) expect(purchaseProject(s, id)).toBe(true);
  expect(machine(s, false)).toMatchObject({
    quantum: true, annealed: true, lattice: true, extrusion: 0, turns: 1, buyer: 'on',
  });
  for (const [i, id] of [8, 7].entries()) {
    expect(purchaseProject(s, id)).toBe(true);
    expect(machine(s, false).extrusion).toBe(i + 1);
  }
  toggleWireBuyer(s);
  clipClick(s, 1000);
  expect(machine(s, false)).toMatchObject({ buyer: 'off', turns: 0, supplied: false });
  buyWire(s);
  expect(machine(s, false)).toMatchObject({ turns: 20, supplied: true });
  produceClips(s, s.wire - .5);
  expect(machine(s, false)).toMatchObject({ turns: 0, supplied: false });
});

test('research prepares the mounts, only the first MegaClipper opens a second lane', () => {
  const s = workshop();
  clipClick(s, 10);
  for (let i = 0; i < 75; i++) makeClipper(s);
  expect(machine(s, false)).toMatchObject({ clips: 3, mounting: false });
  for (const [stage, id] of [22, 23, 24, 25].entries()) {
    expect(purchaseProject(s, id)).toBe(true);
    expect(machine(s, false)).toMatchObject({ clips: 3, mounting: true, mega: 0, megaStage: stage });
  }
  makeMegaClipper(s);
  expect(machine(s, false)).toMatchObject({ clips: 6, mega: 1, megaStage: 3 });
});

test('actual output drives the shaft, including artifacts, empty wire and reduced motion', () => {
  const s = workshop();
  const speeds = [];
  for (const [auto, mega] of [[1, 0], [10, 0], [75, 0], [75, 1], [150, 100]]) {
    s.clipmakerLevel = auto;
    s.megaClipperLevel = mega;
    s.activeArtifacts = [A.WURTZITE_FANG, A.LONSDALEITE_CLAW];
    s.clips = 0;
    s.wire = 1e9;
    const output = autoClipperOutput(s) + megaClipperOutput(s);
    for (let frame = 0; frame < 60; frame++) {
      const before = machine(s, false).angle;
      produceClips(s, output * 10);
      const delta = (machine(s, false).angle - before + 360) % 360;
      expect(delta).toBeGreaterThan(0);
      expect(delta).toBeLessThanOrEqual(19);
      if (!frame) speeds.push(delta);
      expect(machine(s, true).angle).toBe(0);
    }
  }
  expect(speeds).toEqual([...speeds].sort((a, b) => a - b));
  expect(speeds[speeds.length - 1]).toBeGreaterThan(speeds[0]);
  s.wire = 0;
  const saved = JSON.stringify(s);
  const stopped = machine(s, false);
  produceClips(s, 1000);
  expect(machine(s, false)).toEqual(stopped);
  expect(JSON.stringify(s)).toBe(saved);
});

test('switching gears never moves an idle machine, even after a long run', () => {
  const s = workshop();
  s.clips = 2_674_483_015;
  s.wire = 0;
  let gear = gearFor(s);
  const stopped = machine(s, false, gear).angle;
  for (let i = 0; i < 75; i++) {
    makeClipper(s);
    gear = gearFor(s, gear);
    expect(machine(s, false, gear).angle).toBe(stopped);
    expect(gearFor(s, gear)).toBe(gear);
  }
  expect(purchaseProject(s, 22)).toBe(true);
  makeMegaClipper(s);
  gear = gearFor(s, gear);
  expect(machine(s, false, gear).angle).toBe(stopped);
  buyWire(s);
  produceClips(s, megaClipperOutput(s));
  expect(machine(s, false, gear).angle).not.toBe(stopped);
});

test('legacy values outside the normal upgrade range keep one stable gear', () => {
  const s = workshop();
  makeClipper(s);
  s.clips = 9e307;
  for (const boost of [-3, 0, 1e308]) {
    s.clipperBoost = boost;
    const gear = gearFor(s);
    expect(gearFor(s, gear)).toBe(gear);
    expect(machine(s, false, gear).angle).toBeGreaterThanOrEqual(0);
    expect(machine(s, false, gear).angle).toBeLessThan(360);
  }
});
