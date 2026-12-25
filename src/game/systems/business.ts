import { random } from '../random';
import type { GameState } from '../state';
import { A, hasActiveArtifact } from '../artifacts';

export const MIN_CLIP_PRICE = 0.01;
export const REVENUE_WINDOW_SECONDS = 10;
export const SALES_INTERVAL_TICKS = 10;

export type Market = Pick<GameState, 'margin' | 'marketingLvl' | 'marketingEffectiveness' | 'demandBoost' | 'prestigeU'>;

export function marketingAtLevel(level: number): number {
  return Math.pow(1.1, level - 1);
}

export function demandAtPrice(s: Market, marketing: number, price = s.margin): number {
  const demand = (0.8 / price) * marketing * s.marketingEffectiveness * s.demandBoost;
  return demand + (demand / 10) * s.prestigeU;
}

export function orderSize(demand: number): number {
  return Math.floor(0.7 * Math.pow(demand, 1.15));
}

// Orders shrink monotonically with price. Use the same whole-clip cutoff as
// a sale, even on the first frame after a price or advertising change.
function lastSellingPrice(s: Market, marketing: number): number | null {
  let low = 0;
  let high = Math.ceil(s.margin * 100);
  if (!Number.isSafeInteger(high)) return null;
  while (high - low > 1) {
    const cents = low + Math.floor((high - low) / 2);
    if (orderSize(demandAtPrice(s, marketing, cents / 100)) > 0) low = cents;
    else high = cents;
  }
  return low > 0 ? low / 100 : null;
}

export function marketQuote(s: Market) {
  const marketing = marketingAtLevel(s.marketingLvl);
  const demand = demandAtPrice(s, marketing);
  const size = orderSize(demand);
  return {
    multiplier: marketing * s.marketingEffectiveness,
    orderSize: size,
    chancePercent: size > 0 ? Math.min(100, demand) : 0,
    sellingPrice: size > 0 ? null : lastSellingPrice(s, marketing),
  };
}

// ── Wire buying ───────────────────────────────────────────────────────────
export function buyWire(s: GameState): void {
  if (s.funds < s.wireCost) return;
  const free = hasActiveArtifact(s, A.UNSTABLE_WIRE_PORTAL) && random(s) < 0.5;
  s.wirePriceTimer = 0;
  s.wire += s.wireSupply;
  if (!free) s.funds -= s.wireCost;
  s.wirePurchase++;
  s.wireBasePrice += 0.05;
}

// ── Wire price — adjustWirePrice() ───────────────────────────────────────
// Called every 100ms (ticks % 10 === 0).
export function tickWirePrice(s: GameState): void {
  s.wirePriceTimer++;
  if (s.wirePriceTimer > 250 && s.wireBasePrice > 15) {
    s.wireBasePrice -= s.wireBasePrice / 1000;
    s.wirePriceTimer = 0;
  }
  if (random(s) < 0.015) {
    s.wirePriceCounter++;
    const wireAdjust = 6 * Math.sin(s.wirePriceCounter);
    s.wireCost = Math.ceil(s.wireBasePrice + wireAdjust);
  }
}

// ── Clip selling — sellClips() ────────────────────────────────────────────
// Called every 100ms (ticks % 10 === 0) with probability demand/100.
export function tickSales(s: GameState): void {
  if (random(s) < s.demand / 100 && s.unsoldClips > 0) {
    const clipsDemanded = orderSize(s.demand);
    if (clipsDemanded > s.unsoldClips) {
      s.transaction = Math.floor(s.unsoldClips * s.margin * 1000) / 1000;
      s.funds += s.transaction;
      s.income += s.transaction;
      s.clipsSold += s.unsoldClips;
      s.unsoldClips = 0;
    } else {
      s.transaction = Math.floor(clipsDemanded * s.margin * 1000) / 1000;
      s.funds = Math.floor((s.funds + s.transaction) * 100) / 100;
      s.income += s.transaction;
      s.clipsSold += clipsDemanded;
      s.unsoldClips -= clipsDemanded;
    }
  }
}

export function averageRevenue(samples: readonly number[]): number {
  let sum = 0;
  for (const sample of samples) sum = Math.round((sum + sample) * 100) / 100;
  return samples.length ? sum / samples.length : 0;
}

export function revenueSample(s: Pick<GameState, 'income' | 'prevIncome'>): number {
  return Math.round((s.income - s.prevIncome) * 100) / 100;
}

// ── Revenue — calculateRev() ──────────────────────────────────────────────
// Called every 1000ms (ticks % 100 === 0). Mirrors original secTimer logic.
export function tickRevenue(s: GameState): void {
  const incomeLastSecond = revenueSample(s);
  s.prevIncome = s.income;
  s.incomeTracker.push(incomeLastSecond);
  if (s.incomeTracker.length > REVENUE_WINDOW_SECONDS) {
    s.incomeTracker.splice(0, s.incomeTracker.length - REVENUE_WINDOW_SECONDS);
  }
  const trueAvgRev = averageRevenue(s.incomeTracker);
  // Preserve the historic forecast fields in saves. RevTracker displays
  // receipts and actual clips sold independently of this fractional estimate.
  const chanceOfPurchase = Math.min(1, s.demand / 100);
  const expectedAvgSales = chanceOfPurchase * 0.7 * Math.pow(s.demand, 1.15) * 10;
  if (s.unsoldClips < 1) {
    s.avgRev = trueAvgRev;
    s.avgSales = s.margin > 0 ? trueAvgRev / s.margin : 0;
  } else if (s.demand > s.unsoldClips) {
    s.avgRev = trueAvgRev;
    s.avgSales = s.margin > 0 ? trueAvgRev / s.margin : 0;
  } else {
    s.avgSales = expectedAvgSales;
    s.avgRev = expectedAvgSales * s.margin;
  }
}
