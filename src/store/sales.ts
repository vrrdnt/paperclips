import { TICK_MS } from '../game/engine';
import type { GameState } from '../game/state';
import { REVENUE_WINDOW_SECONDS } from '../game/systems/business';

type Reading = Pick<GameState, 'ticks' | 'clipsSold'>;
type Run = Reading & Pick<GameState, 'humanFlag' | 'projectFlags'>;
const SECOND = 1000 / TICK_MS;

export interface SalesWindow {
  readonly readings: readonly Reading[];
  readonly seconds: number;
  readonly clipsPerSecond: number | null;
}

/** Price changes make revenue divided by today's price an unreliable count.
 * Measure delivered clips against simulation time, including delayed frames. */
export function sampleSales(previous: SalesWindow | null, state: Run): SalesWindow | null {
  if (!state.humanFlag || state.projectFlags[42] !== 1) return null;
  const { ticks, clipsSold } = state;
  const last = previous?.readings[previous.readings.length - 1];
  const continuing = last && ticks >= last.ticks && clipsSold >= last.clipsSold;
  if (continuing && ticks - last.ticks < SECOND) return previous;

  const cutoff = ticks - SECOND * REVENUE_WINDOW_SECONDS;
  const readings = continuing ? previous.readings.filter(sample => sample.ticks >= cutoff) : [];
  readings.push({ ticks, clipsSold });
  const first = readings[0];
  const seconds = (ticks - first.ticks) / SECOND;
  const clipsPerSecond = seconds ? (clipsSold - first.clipsSold) / seconds : null;
  return { readings, seconds, clipsPerSecond };
}
