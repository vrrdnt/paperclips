import { create } from 'zustand';
import type { GameState } from '../game/state';
import { portfolioValue } from '../game/systems/investments';
import { createSnapshot, type DisplaySnapshot } from './snapshot';
export type { DisplaySnapshot } from './snapshot';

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
    portfolio: append(histories.portfolio, portfolioValue(state)),
  };
}

type FrameKind = 'update' | 'sample' | 'replace';

interface GameStore {
  snap: DisplaySnapshot | null;
  histories: Histories;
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
    revision: 0,
    offlineProgress: null,
    publish: (state, kind, offlineProgress = null) => set(previous => {
      const snap = createSnapshot(state, previous.snap);
      const histories = kind === 'replace' || !previous.snap ? sample(emptyHistories(), state)
        : kind === 'sample' ? sample(previous.histories, state)
        : previous.histories;
      if (snap === previous.snap && histories === previous.histories && offlineProgress === previous.offlineProgress) return previous;
      // Publishing these separately mounts the new layout under the old key
      // first. That can discard a user's first tap before the next paint.
      const revision = kind === 'replace' ? previous.revision + 1 : previous.revision;
      return { snap, histories, revision, offlineProgress };
    }),
  }));
}

export const useGameStore = createGameStore();
