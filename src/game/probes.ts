import type { GameState } from './state';
import { A, effectiveProbeAttr, type ArtifactId } from './artifacts';

export const PROBE_BASE_COST = 1e17;
export const PROBE_ATTRIBUTES = [
  'probeSpeed', 'probeNav', 'probeRep', 'probeHaz',
  'probeFac', 'probeHarv', 'probeWire', 'probeCombat',
] as const;
export type ProbeAttr = typeof PROBE_ATTRIBUTES[number];

const bonuses: Partial<Record<ProbeAttr, ArtifactId>> = {
  probeSpeed: A.ABANDONED_HYPERBOLIC_SOLITON,
  probeNav: A.CADASTRAL_MAP,
  probeRep: A.LABYRINTH_THREAD,
  probeHaz: A.GRAPHENE_SHELL,
  probeCombat: A.BATTLE_BEACON,
};

// Artifacts improve performance without allocating or refunding trust.
export function probeLevel<K extends ProbeAttr>(s: Pick<GameState, K | 'activeArtifacts'>, key: K): number {
  const artifact = bonuses[key];
  return artifact ? effectiveProbeAttr(s, s[key], artifact) : s[key];
}

export function canLaunchProbe(s: Pick<GameState, 'unusedClips'>): boolean {
  return s.unusedClips >= PROBE_BASE_COST;
}

export function probeUsed(s: Pick<GameState, ProbeAttr>): number {
  return s.probeSpeed + s.probeNav + s.probeRep + s.probeHaz +
    s.probeFac + s.probeHarv + s.probeWire + s.probeCombat;
}

export function probeTrustCost(trust: number): number {
  return Math.floor(Math.pow(trust + 1, 1.47) * 500);
}

// Projects read the saved values at tick boundaries. Buttons and commands
// use the same calculations immediately, even between two simulation ticks.
export function syncProbeDesign(s: GameState) {
  s.probeTrustUsed = probeUsed(s);
  s.probeTrustCost = probeTrustCost(s.probeTrust);
}
