import { create } from 'zustand';
import type { GameState } from '../game/state';
import { createSnapshot } from './snapshot';

export type DisplaySnapshot = Readonly<GameState>;

const HISTORY_LEN = 80;

export interface Histories {
  clipRate: number[];
  revenue: number[];
  wireCost: number[];
  portfolio: number[];
}

function append(series: number[], value: number): number[] {
  const next = series.slice(1 - HISTORY_LEN);
  next.push(value);
  return next;
}

const emptyHistories = (): Histories => ({
  clipRate: [], revenue: [], wireCost: [], portfolio: [],
});

function sample(histories: Histories, state: GameState): Histories {
  return {
    clipRate: append(histories.clipRate, state.clipRate),
    revenue: append(histories.revenue, state.funds),
    wireCost: append(histories.wireCost, state.wireCost),
    portfolio: append(histories.portfolio, state.bankroll + state.stocks.reduce((sum, stock) => sum + stock.val, 0)),
  };
}

type FrameKind = 'update' | 'sample' | 'replace';

interface GameStore {
  snap: DisplaySnapshot | null;
  histories: Histories;
  publish: (state: GameState, kind: FrameKind) => void;
}

// Publish a complete frame in one notification. Loading a save seeds exactly
// one chart sample, and commands between timer samples only refresh the state.
export function createGameStore() {
  return create<GameStore>(set => ({
    snap: null,
    histories: emptyHistories(),
    publish: (state, kind) => set(previous => {
      const snap = createSnapshot(state, previous.snap);
      const histories = kind === 'replace' || !previous.snap ? sample(emptyHistories(), state)
        : kind === 'sample' ? sample(previous.histories, state)
        : previous.histories;
      if (snap === previous.snap && histories === previous.histories) return previous;
      return { snap, histories };
    }),
  }));
}

export const useGameStore = createGameStore();
