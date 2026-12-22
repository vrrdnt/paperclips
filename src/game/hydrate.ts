import { GameState, makeInitialState, Stock } from './state';
import { message } from '../i18n/message';
import { reconstructReadoutsFromProjectFlags } from './projectReadouts';
import { isFinalMapCell, normalizeArtifactState } from './artifacts';
import { normalizeSelectedStrategy, TOURNAMENT_MATCH_TICKS, validStrategies } from './tournament';
import { progressError, SaveFormatError, validateSavedState } from './saveValidation';
import { ENDING_CREDITS } from './ending';
import { displayMessage } from './messages';
import { creativitySpeedForProcessors } from './systems/computing';
import { PROBE_ATTRIBUTES, syncProbeDesign } from './probes';
import { normalizeBattleQueue, normalizeBattleRuntime } from './systems/combat';
import { MIN_CLIP_PRICE, REVENUE_WINDOW_SECONDS } from './systems/business';
import { clampSwarmFocus } from './systems/swarm';

type WholeLevelKey = 'factoryLevel' | 'harvesterLevel' | 'wireDroneLevel';
type PartialSpawnKey = 'partialFactorySpawn' | 'partialHarvesterSpawn' | 'partialWireDroneSpawn';
type LegacySavedState = Partial<GameState> & {
  maxPort?: number;
  riskiness?: number;
  prevIncome?: number;
  battleNumbers?: number[];
};
type LegacyStock = Stock & { total?: number };

const BATTLE_NAME_COUNT = 105;

function finiteNonNegative(value: number): number {
  return isFinite(value) ? Math.max(0, value) : 0;
}

function finiteNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function mergePartialSpawnLevel(s: GameState, levelKey: WholeLevelKey, partialKey: PartialSpawnKey): void {
  s[levelKey] = finiteNonNegative(s[levelKey]) + finiteNonNegative(s[partialKey]);
  s[partialKey] = 0;
}

function normalizeProbeDesign(s: GameState): void {
  if (s.projectFlags[131] !== 1) {
    s.probeCombat = 0;
  }

  for (const key of PROBE_ATTRIBUTES) {
    s[key] = Math.floor(finiteNonNegative(s[key]));
  }

  s.probeTrust = Math.floor(finiteNonNegative(s.probeTrust));
  syncProbeDesign(s);
}

function normalizeBattleNameNumbers(s: GameState, loaded: LegacySavedState): void {
  const saved = Array.isArray(loaded.battleNameNumbers)
    ? loaded.battleNameNumbers
    : Array.isArray(loaded.battleNumbers)
      ? loaded.battleNumbers
      : s.battleNameNumbers;
  s.battleNameNumbers = Array.from({ length: BATTLE_NAME_COUNT }, (_, i) => {
    const value = Number(saved?.[i]);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 1;
  });
}

function normalizeTournamentState(s: GameState): void {
  normalizeSelectedStrategy(s);
  s.hMove = s.hMove === 2 ? 2 : 1;
  s.vMove = s.vMove === 2 ? 2 : 1;
  s.hMovePrev = s.hMovePrev === 2 ? 2 : 1;
  s.vMovePrev = s.vMovePrev === 2 ? 2 : 1;
}

function normalizeCurrentTournament(s: GameState): void {
  const ct = s.currentTournament;
  if (!ct) return;
  ct.stratH ||= s.selectedStrategy;
  ct.stratV ||= ct.results[0]?.split(':')[0] ?? '';
  // The earliest saves paid immediately, with only an unlabeled matrix and
  // scores. Keep those results without crediting an already paid tournament.
  ct.choiceNames ??= ['A', 'B'];
  ct.pendingYomi = Math.floor(finiteNonNegative(ct.pendingYomi ?? ct.baseYomi ?? 0));
  if (ct.baseYomi !== undefined) ct.baseYomi = Math.floor(finiteNonNegative(ct.baseYomi));
  ct.strategies = validStrategies(ct.strategies) ? [...ct.strategies] : [...s.strategies];
  ct.totalRounds = ct.strategies.length ** 2;
  const duration = ct.totalRounds * TOURNAMENT_MATCH_TICKS;
  const remaining = ct.ticksRemaining ?? (ct.pendingYomi > 0 ? duration : 0);
  ct.ticksRemaining = Math.min(duration, Math.floor(finiteNonNegative(remaining)));
  if (ct.pendingYomi > 0 && ct.ticksRemaining === 0) ct.ticksRemaining = 1;
}

function normalizeDemandBoost(s: GameState): void {
  const projectBoost =
    (s.projectFlags[37] === 1 ? 5 : 1) *
    (s.projectFlags[38] === 1 ? 10 : 1);
  const prestigeBoost = 1 + finitePrestige(s.prestigeU) * 0.1;
  const bakedPrestigeBoost = projectBoost * prestigeBoost;

  if (s.prestigeU > 0 && Math.abs(s.demandBoost - bakedPrestigeBoost) < 1e-9) {
    s.demandBoost = projectBoost;
  }
}

function normalizeMarketingCost(s: GameState): void {
  const wrongFormulaCost = Math.pow(2, s.marketingLvl) * 100;
  if (s.marketingLvl > 1 && Math.abs(s.adCost - wrongFormulaCost) < 1e-9) {
    s.adCost = Math.floor(s.adCost / 2);
  }
}

function normalizeInvestmentState(s: GameState, loaded: LegacySavedState): void {
  if (!Array.isArray(s.stocks)) s.stocks = [];

  for (const st of s.stocks as LegacyStock[]) {
    st.price = finiteNonNegative(finiteNumber(st.price));
    st.prevPrice = finiteNonNegative(finiteNumber(st.prevPrice, st.price));
    st.amount = finiteNonNegative(finiteNumber(st.amount));
    st.profit = finiteNumber(st.profit);
    st.age = finiteNonNegative(finiteNumber(st.age));
    st.val = finiteNonNegative(finiteNumber(st.val, finiteNumber(st.total, st.price * st.amount)));
    st.priceHistory = Array.isArray(st.priceHistory)
      ? st.priceHistory.map(v => finiteNonNegative(finiteNumber(v))).slice(-20)
      : [st.price];
  }

  if (!loaded.investRisk && Number.isFinite(loaded.riskiness)) {
    s.investRisk = loaded.riskiness === 7 ? 'low' : loaded.riskiness === 1 ? 'hi' : 'med';
  }
  s.portfolioSize = Math.max(5, finiteNumber(s.portfolioSize), finiteNumber(loaded.maxPort), s.stocks.length);
  s.ledger = finiteNumber(s.ledger);
  s.stockReportCounter = finiteNonNegative(finiteNumber(s.stockReportCounter));
}

export function hydrateGameState(input: unknown): GameState {
  const loaded = validateSavedState(input);
  const initial = makeInitialState();
  const merged = { ...initial, ...structuredClone(loaded) };
  // Legacy saves bypassed the controls' one-cent floor. Demand divides by
  // this price on the very first tick, including during offline progress.
  merged.margin = Math.max(MIN_CLIP_PRICE, merged.margin);
  // A focus outside the control's range would reverse matter or wire flow.
  merged.sliderPos = clampSwarmFocus(merged.sliderPos);
  // Preserve a pending payout, but never reset to an already finished period.
  if (merged.giftPeriod <= 0) merged.giftPeriod = initial.giftPeriod;
  merged.incomeTracker = merged.incomeTracker.slice(-REVENUE_WINDOW_SECONDS);
  merged.qChips = Array.from({ length: 10 }, (_, i) => merged.qChips[i] ?? 0);
  merged.nextQchip = Math.max(0, Math.min(10, Math.floor(merged.nextQchip)));
  normalizeArtifactState(merged);
  // Previous builds allowed Accept in the terminal mobile world. Restore the
  // remaining ending choice rather than stranding that already-accepted save.
  if (isFinalMapCell(merged) && merged.projectFlags[147] === 1 && !merged.projectFlags[148]) {
    delete merged.projectFlags[147];
    merged.hiddenProjectIds = merged.hiddenProjectIds.filter(id => id !== 148);
  }
  normalizeTournamentState(merged);
  normalizeCurrentTournament(merged);
  normalizeProbeDesign(merged);
  const battle = normalizeBattleQueue(merged);
  if (battle) {
    normalizeBattleRuntime(battle, merged.battleScale);
    if (![battle.clipProbes, battle.drifterProbes, battle.initialClipProbes, battle.initialDrifterProbes].every(Number.isFinite)) {
      throw new SaveFormatError(message('save.invalid.battle'));
    }
    merged.battleName ||= battle.name;
    merged.battleScale ||= battle.scale || battle.unitSize;
  }
  normalizeBattleNameNumbers(merged, input as LegacySavedState);
  normalizeDemandBoost(merged);
  normalizeMarketingCost(merged);
  normalizeInvestmentState(merged, input as LegacySavedState);
  merged.randomState = merged.randomState >>> 0;
  merged.autoTourneyTicks = Math.max(0, Math.floor(merged.autoTourneyTicks));
  merged.battleFrameAccumulator = Math.max(0, merged.battleFrameAccumulator) % 16;
  if (typeof (loaded as LegacySavedState & { threnodyDisplayTitle?: unknown }).threnodyDisplayTitle !== 'string' ||
      merged.threnodyDisplayTitle.length === 0) {
    merged.threnodyDisplayTitle = typeof merged.threnodyTitle === 'string' && merged.threnodyTitle.length > 0
      ? merged.threnodyTitle
      : initial.threnodyDisplayTitle;
  }
  if (!Number.isFinite((loaded as LegacySavedState).prevIncome)) {
    merged.prevIncome = finiteNumber(merged.income);
  }

  mergePartialSpawnLevel(merged, 'factoryLevel', 'partialFactorySpawn');
  mergePartialSpawnLevel(merged, 'harvesterLevel', 'partialHarvesterSpawn');
  mergePartialSpawnLevel(merged, 'wireDroneLevel', 'partialWireDroneSpawn');

  if (typeof merged.tourneyResult !== 'string') merged.tourneyResult = initial.tourneyResult;
  merged.readouts = reconstructReadoutsFromProjectFlags(merged);
  for (const credit of ENDING_CREDITS.slice(0, Math.max(0, merged.milestoneFlag - 15))) displayMessage(merged, credit);

  // This is saved gameplay state, not merely a derived display value: the
  // original's initial processor and a post-Xavier processor differ in speed.
  if (loaded.creativitySpeed === undefined) {
    merged.creativitySpeed = merged.processors === 1 ? 1 : creativitySpeedForProcessors(merged.processors);
  }

  const invalid = progressError(merged);
  if (invalid) throw new SaveFormatError(message(invalid));
  return merged;
}


function finitePrestige(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
