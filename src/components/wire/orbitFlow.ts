import { probeLevel } from '../../game/probes';
import type { GameState } from '../../game/state';
import type { ProductionForecast } from '../../game/systems/space';
import { CYCLE, HANDOFF } from './transfer';

export const orbitViews = {
  live: { box: '-10 -43 396 170', still: HANDOFF },
  pass: { box: '-10 -10 204 132', still: HANDOFF },
  wind: { box: '65 -10 163 132', still: 233 },
  load: { box: '121 -10 216 132', still: 341 },
  press: { box: '207 -9 179 129', still: 68 },
};
export type Step = keyof typeof orbitViews;

type Fleet = Pick<GameState, 'probeCount' | 'probeSpeed' | 'probeNav' | 'activeArtifacts' |
  'foundMatter' | 'totalMatter' | 'harvesterLevel' | 'wireDroneLevel' | 'factoryLevel'>;
type Rates = Pick<ProductionForecast, 'harvest' | 'winding' | 'clips'>;

// A glyph represents a batch. Compress dozens of orders of magnitude so
// the handoff, winding and press stroke stay legible even at the end.
function tempo(count: number, rate: number) {
  if (!(count >= 1 && rate > 0)) return 0;
  if (rate < 500) return Math.max(.5, 1 - Math.round(3 * Math.log10(500 / rate)) / 12);
  // A massive installed fleet cannot accelerate a trickle of material.
  const busy = Math.min(Math.floor(count), rate / 500);
  const scale = Math.log10(busy) + Math.max(0, Math.log10(rate) - 3);
  return Math.min(3.25, 1 + Math.round(3 * Math.sqrt(scale)) / 12);
}

function batch(count: number) {
  return count < 1 ? 0 : count < 2 ? 1 : count < 1e6 ? 2 : 3;
}

export function orbitDrive(s: Fleet, line: Rates) {
  const probes = Math.max(0, Math.floor(s.probeCount));
  const speed = probeLevel(s, 'probeSpeed'), nav = probeLevel(s, 'probeNav');
  const exploring = probes > 0 && speed > 0 && nav > 0 && s.foundMatter < s.totalMatter;
  const formation = probes ? Math.min(probes, 12, 1 + Math.ceil(2 * Math.sqrt(Math.log10(probes)))) : 0;
  return {
    formation,
    cruise: exploring ? Math.min(3, .5 + formation / 10 + Math.log2(Math.max(1, speed * nav)) / 4) : 0,
    oreBatch: batch(s.harvesterLevel), reelBatch: batch(s.wireDroneLevel), clipBatch: batch(s.factoryLevel),
    mining: tempo(s.harvesterLevel, line.harvest),
    winding: tempo(s.wireDroneLevel, line.winding),
    pressing: tempo(s.factoryLevel, line.clips * 100),
  };
}
export type Drive = ReturnType<typeof orbitDrive>;

export function lineSpeed({ mining, winding, pressing }: Drive, view: Step) {
  if (view === 'pass') return mining || winding;
  if (view === 'wind') return winding;
  if (view === 'load') return winding || pressing;
  if (view === 'press') return pressing;
  // Keep cargo attached to its carrier. All operating stations in the
  // overview share one clock, even when their capacities differ.
  const active = Number(!!mining) + Number(!!winding) + Number(!!pressing);
  return active ? (mining + winding + pressing) / active : 0;
}

export interface OrbitClock {
  time: number;
  work: number;
  flight: number;
  speed: number;
  cruise: number;
}

// Rebase at each speed change. Multiplying a long-running save's absolute
// tick count by the latest speed would teleport cargo across the station.
export function advanceOrbit(from: OrbitClock, time: number, speed: number, cruise: number): OrbitClock {
  const elapsed = time - from.time;
  return {
    time, speed, cruise,
    work: from.work + elapsed * from.speed,
    flight: from.flight + elapsed * from.cruise,
  };
}

// Start a newly opened step just before the action that gives it its name.
export function startingPhase(view: Step, time: number) {
  if (view === 'pass') return 28;
  if (view === 'wind') return 119;
  if (view === 'load') return 262;
  if (view === 'press') return 378;
  return time % CYCLE;
}

// Replay only the useful part of a transfer in the first two close-ups.
// Each loop begins and ends with the cargo outside the view or consumed.
export function viewTime(work: number, view: Step, running: boolean) {
  if (!running) return orbitViews[view].still;
  const length = view === 'pass' ? 275 : view === 'wind' ? 301 : CYCLE;
  return (view === 'wind' ? 64 : 0) + ((work % length) + length) % length;
}
