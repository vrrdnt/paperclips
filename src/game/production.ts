import type { GameState } from './state';
import { A, activeArtifactMultiplier } from './artifacts';

export const CLIPPER_PAYOUT_CHANCE = 0.05;
export const MEGA_BONUS_CHANCE = 0.06;
export const EXTRA_MEGA_CLIPPERS = 6;

export function clipperPrice(level: number): number {
  return Math.pow(1.1, level) + 5;
}

export function megaClipperPrice(level: number): number {
  return Math.pow(1.07, level) * 1000;
}

export function clipperPayout(level: number): number {
  return level * 1000;
}

// Requested clips per tick, before wire runs out. The shop can also
// quote a single machine with the current project and artifact bonuses.
export function autoClipperOutput(s: Pick<GameState, 'clipperBoost' | 'activeArtifacts' | 'clipmakerLevel'>,
  level = s.clipmakerLevel): number {
  return s.clipperBoost * activeArtifactMultiplier(s, A.WURTZITE_FANG) * (level / 100);
}

export function megaClipperOutput(s: Pick<GameState, 'megaClipperBoost' | 'activeArtifacts' | 'megaClipperLevel'>,
  level = s.megaClipperLevel): number {
  return s.megaClipperBoost * activeArtifactMultiplier(s, A.LONSDALEITE_CLAW) * (level * 5);
}

export type FactoryState = Pick<GameState, 'factoryLevel' | 'factoryBoost' | 'factoryRate' | 'activeArtifacts' | 'powMod'>;

// Wire requested per tick. Partial factories contribute to the boost but
// only whole factories run the presses.
export function factoryDemand(s: FactoryState): number {
  const boost = s.factoryBoost > 1 ? s.factoryBoost * s.factoryLevel : 1;
  const artifact = activeArtifactMultiplier(s, A.QUARK_GLUON_HEART);
  return s.powMod * boost * Math.floor(s.factoryLevel) * s.factoryRate * artifact;
}

export function clipOutput(wire: number, requested: number): number {
  if (!Number.isFinite(requested) || requested <= 0 || wire < 1) return 0;
  return Math.min(requested, wire);
}

// Shared by manual production, clippers, and factories. Return the actual amount
// so final manual clips are counted only when wire was consumed.
export function produceClips(s: GameState, requested: number): number {
  const amount = clipOutput(s.wire, requested);
  if (!amount) return 0;
  s.clips += amount;
  s.unusedClips += amount;
  s.unsoldClips += amount;
  s.wire -= amount;
  return amount;
}
