import { performance } from 'node:perf_hooks';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { hydrateGameState } from '../src/game/hydrate';
import { tick } from '../src/game/loop';
import type { GameState } from '../src/game/state';
import { createSnapshot } from '../src/store/snapshot';

// One simulated hour on 9d2d39a with seed 1234, including the 100 operation
// increments below. Timings vary by runner and never decide correctness.
const reference = {
  '03-phase1-late': 'b1cf68c5487dc0737b8d9ba4c3bac7ffcfdc963eee827b49f09c3659eed00913',
  '05-phase2-swarm': '012abb7026531ff2866cbdf4dede51b623fd55b74720c90987b73de540c7f7de',
  '06-phase3-space': 'cbf9292e02fd82ac6d3deef19fa8def2bb9b64de0d18bc64ca6b12b29e680a07',
  'space-combat': '7fbfd271e5feda3409b4fe1331f081a10fa76caef99c88475f6a3357d11c6a2f',
};

// Sample the display at its normal 10 Hz cadence. Time the copy separately
// so a slow simulation tick does not get counted as a slow display update.
function liveSnapshotMs(state: GameState): number {
  let previous = createSnapshot(state);
  const samples: number[] = [];
  for (let frame = 0; frame < 300; frame++) {
    for (let step = 0; step < 10; step++) tick(state);
    const start = performance.now();
    previous = createSnapshot(state, previous);
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  const middle = samples.length / 2;
  return Number(((samples[middle - 1] + samples[middle]) / 2).toFixed(3));
}

const verify = process.argv[2] === '--verify';
const seconds = verify ? 3600 : Number(process.argv[2] || 3600);
if (!Number.isFinite(seconds) || seconds <= 0) throw new Error('Pass a positive number of simulated seconds.');
for (const [name, expected] of Object.entries(reference)) {
  const file = name === 'space-combat' ? '06-phase3-space' : name;
  const state = hydrateGameState(JSON.parse(readFileSync(`dev-saves/${file}.json`, 'utf8')));
  if (name === 'space-combat') Object.assign(state, {
    probeCount: 1e12, drifterCount: 1e10, probeRep: 10, probeHaz: 10, probeCombat: 5,
    probeSpeed: 2, probeNav: 2, probeFac: 1, probeHarv: 1, probeWire: 1, probeTrust: 32,
  });
  state.randomState = 1234;
  const start = performance.now();
  for (let i = 0; i < seconds * 100; i++) tick(state);
  const elapsed = performance.now() - start;
  // Keep the original 100 operation increments and reference hash intact.
  // Only the separate display probe advances another 30 simulated seconds.
  const live = structuredClone(state);
  let snapshot = createSnapshot(state);
  const snapshotStart = performance.now();
  for (let i = 0; i < 100; i++) { state.operations++; snapshot = createSnapshot(state, snapshot); }
  const snapshotMs = Number(((performance.now() - snapshotStart) / 100).toFixed(3));
  const stateHash = createHash('sha256').update(JSON.stringify(state)).digest('hex');
  console.log(JSON.stringify({
    stage: name, simulatedSeconds: seconds, cpuMs: Math.round(elapsed),
    realtimeMultiplier: Math.round(seconds * 1000 / elapsed),
    snapshotMs, liveSnapshotMs: liveSnapshotMs(live),
    battles: state.battleId, probes: state.probeCount, stateHash,
  }));
  if (verify && stateHash !== expected) {
    console.error(`${name} diverged from 9d2d39a after ${seconds} seconds. Expected ${expected}, received ${stateHash}.`);
    process.exitCode = 1;
  }
}
