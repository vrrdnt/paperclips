import { create } from 'zustand';
import type { GameState } from '../game/state';
import { portfolioValue } from '../game/systems/investments';
import { createSnapshot, type DisplaySnapshot } from './snapshot';
import { sampleSales, type SalesWindow } from './sales';
export type { DisplaySnapshot } from './snapshot';

const HISTORY_LEN = 80;

export interface Histories {
  clipRate: number[];
  revenue: number[];
  wireCost: number[];
  portfolio: number[];
}

function append(series: number[], value: number): number[] {
  // Shifting a full, constant history produces the same chart. Keep its
  // identity until a different value arrives, including across commands.
  if (series.length === HISTORY_LEN && series.every(sample => Object.is(sample, value))) return series;
  const next = series.slice(1 - HISTORY_LEN);
  next.push(value);
  return next;
}

const emptyHistories = (): Histories => ({
  clipRate: [], revenue: [], wireCost: [], portfolio: [],
});

function sample(histories: Histories, state: GameState): Histories {
  const clipRate = append(histories.clipRate, state.clipRate);
  const revenue = append(histories.revenue, state.funds);
  const wireCost = append(histories.wireCost, state.wireCost);
  const portfolio = append(histories.portfolio, portfolioValue(state));
  if (clipRate === histories.clipRate && revenue === histories.revenue &&
      wireCost === histories.wireCost && portfolio === histories.portfolio) return histories;
  return { clipRate, revenue, wireCost, portfolio };
}

type FrameKind = 'update' | 'sample' | 'replace';

interface GameStore {
  snap: DisplaySnapshot | null;
  histories: Histories;
  sales: SalesWindow | null;
  revision: number;
  offlineProgress: number | null;
  publish: (state: GameState, kind: FrameKind, offlineProgress?: number | null) => void;
}

// Publish a complete frame in one notification. Loading a save seeds exactly
// one chart sample, and commands between timer samples only refresh the state.
export function createGameStore() {
  return create<GameStore>(set => ({
    snap: null,
    histories: emptyHistories(),
    sales: null,
    revision: 0,
    offlineProgress: null,
    publish: (state, kind, offlineProgress = null) => set(previous => {
      // Only the progress meter changes between batches. Keep the covered
      // panels and their histories at the same tick until the final report.
      if (kind !== 'replace' && previous.offlineProgress !== null && offlineProgress !== null) {
        return previous.offlineProgress === offlineProgress ? previous : { offlineProgress };
      }
      const snap = createSnapshot(state, previous.snap);
      const sales = sampleSales(kind === 'replace' ? null : previous.sales, state);
      const histories = kind === 'replace' || !previous.snap ? sample(emptyHistories(), state)
        : kind === 'sample' ? sample(previous.histories, state)
        : previous.histories;
      if (snap === previous.snap && histories === previous.histories && sales === previous.sales &&
          offlineProgress === previous.offlineProgress) return previous;
      // Publishing these separately mounts the new layout under the old key
      // first. That can discard a user's first tap before the next paint.
      const revision = kind === 'replace' ? previous.revision + 1 : previous.revision;
      return { snap, histories, sales, revision, offlineProgress };
    }),
  }));
}

export const useGameStore = createGameStore();
