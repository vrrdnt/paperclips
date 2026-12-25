import { TICK_MS } from '../game/engine';
import { autoClipperOutput, megaClipperOutput } from '../game/production';
import type { GameState } from '../game/state';
import { type marketQuote, REVENUE_WINDOW_SECONDS, SALES_INTERVAL_TICKS } from '../game/systems/business';

type Reading = Pick<GameState, 'ticks' | 'clipsSold'>;
type Run = Reading & Pick<GameState, 'humanFlag' | 'projectFlags'>;
const SECOND = 1000 / TICK_MS;
const FORECAST_TICKS = SECOND * REVENUE_WINDOW_SECONDS;

type Supply = Pick<GameState, 'unsoldClips' | 'wire' | 'wireBuyerFlag' | 'wireBuyerStatus' |
  'wireCost' | 'wireSupply' | 'funds' | 'clipmakerLevel' | 'clipperBoost' | 'megaClipperLevel' |
  'megaClipperBoost' | 'activeArtifacts'>;

/** Average the order opportunities at the selected price, without rolling the
 * game's RNG. Spread stock over the same horizon as the measured rates so a
 * single order doesn't swing the estimate by a whole batch. */
export function estimateSales(s: Supply, quote: ReturnType<typeof marketQuote>): number {
  const demand = quote.orderSize * (quote.chancePercent / 100) * (SECOND / SALES_INTERVAL_TICKS);
  if (s.unsoldClips >= demand * REVENUE_WINDOW_SECONDS) return demand;

  // The WireBuyer can buy at most one spool per tick. Budget only the
  // funds already on hand, at today's wire price, without assuming free rolls.
  const refills = s.wireBuyerFlag && s.wireBuyerStatus === 1 && s.wireCost > 0 && s.funds >= s.wireCost
    ? Math.min(FORECAST_TICKS, Math.floor(s.funds / s.wireCost)) : 0;
  const wire = s.wire + refills * s.wireSupply;
  const capacity = (autoClipperOutput(s) + megaClipperOutput(s)) * FORECAST_TICKS;
  const supply = s.unsoldClips + (wire >= 1 ? Math.min(wire, capacity) : 0);
  return Math.min(demand, supply / REVENUE_WINDOW_SECONDS);
}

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
