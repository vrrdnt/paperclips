import { renderText } from '../i18n/core';
import { message, type LocalizedText } from '../i18n/message';
import { makeInitialState, MAX_SHIPS_PER_SIDE, type GameState } from './state';
import { validStrategies } from './tournament';
import { MIN_CLIP_PRICE } from './systems/business';

export class SaveFormatError extends Error {
  constructor(readonly localized: LocalizedText = message('save.invalid.save.data')) { super(renderText(localized)); this.name = 'SaveFormatError'; }
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function numbers(value: unknown): value is number[] { return Array.isArray(value) && value.every(finite); }
function strings(value: unknown): value is string[] { return Array.isArray(value) && value.every(v => typeof v === 'string'); }

function optionalNumbers(value: Record<string, unknown>, keys: string[], label: string): void {
  if (keys.some(key => value[key] !== undefined && !finite(value[key]))) throw new SaveFormatError(message('save.invalidField', { field: label }));
}

function validateTournament(value: unknown): void {
  if (value == null) return;
  // Early saves have no choice labels or delay. A present but broken scorecard
  // must not silently lose its reward and then replace both good checkpoints.
  if (!object(value) || !Array.isArray(value.payoff) || value.payoff.length !== 2 ||
      !value.payoff.every(row => numbers(row) && row.length === 2) ||
      !strings(value.results) ||
      (value.choiceNames !== undefined && (!strings(value.choiceNames) || value.choiceNames.length !== 2)) ||
      (value.stratH !== undefined && typeof value.stratH !== 'string') ||
      (value.stratV !== undefined && typeof value.stratV !== 'string') ||
      (finite(value.ticksRemaining) && value.ticksRemaining > 0 && value.pendingYomi === undefined && value.baseYomi === undefined)) {
    throw new SaveFormatError(message('save.invalid.tournament'));
  }
  optionalNumbers(value, ['pendingYomi', 'baseYomi', 'ticksRemaining'], 'tournament');
}

/** Validate before migration. Never spread arbitrary imported fields into live state. */
export function validateSavedState(input: unknown): Partial<GameState> {
  if (!object(input)) throw new SaveFormatError();
  // Old builds serialized non-finite demand as null after loading a zero
  // price. Only this derived reading can be rebuilt from the repaired price.
  const value = input.humanFlag === 1 && finite(input.margin) && input.margin < MIN_CLIP_PRICE && input.demand === null
    ? { ...input, demand: undefined } : input;
  for (const key of ['clips', 'wire', 'humanFlag', 'processors', 'memory', 'operations']) {
    if (!finite(value[key])) throw new SaveFormatError(message('save.missingField', { field: key }));
  }
  const defaults = makeInitialState(0);
  for (const [key, fallback] of Object.entries(defaults)) {
    const field = value[key];
    if (field === undefined) continue;
    if (typeof fallback === 'number' && !finite(field)) throw new SaveFormatError(message('save.invalidField', { field: key }));
    if ((typeof fallback === 'string' || typeof fallback === 'boolean') && typeof field !== typeof fallback) {
      throw new SaveFormatError(message('save.invalidField', { field: key }));
    }
  }
  for (const key of ['strategies', 'completedMapCells', 'collectedArtifacts', 'activeArtifacts', 'usedArtifactTriggers', 'usedRunArtifactTriggers']) {
    if (value[key] !== undefined && !strings(value[key])) throw new SaveFormatError(message('save.invalidField', { field: key }));
  }
  if (value.strategies !== undefined && !validStrategies(value.strategies)) throw new SaveFormatError(message('save.invalid.tournament.strategies'));
  for (const key of ['qChips', 'battleNameNumbers', 'incomeTracker', 'activeProjectIds', 'hiddenProjectIds']) {
    if (value[key] !== undefined && !numbers(value[key])) throw new SaveFormatError(message('save.invalidField', { field: key }));
  }
  if (value.projectFlags !== undefined && (!object(value.projectFlags) ||
      !Object.entries(value.projectFlags).every(([id, flag]) => /^\d+$/.test(id) && finite(flag)))) {
    throw new SaveFormatError(message('save.invalid.project.flags'));
  }
  if (value.stocks !== undefined) {
    if (!Array.isArray(value.stocks)) throw new SaveFormatError(message('save.invalid.investments'));
    for (const stock of value.stocks) {
      if (!object(stock) || typeof stock.symbol !== 'string' || !finite(stock.price) || !finite(stock.amount)) {
        throw new SaveFormatError(message('save.invalid.stock'));
      }
      if (stock.priceHistory !== undefined && !numbers(stock.priceHistory)) throw new SaveFormatError(message('save.invalid.stock.history'));
      optionalNumbers(stock, ['prevPrice', 'profit', 'age', 'val', 'total'], 'stock');
    }
  }
  if (value.battles !== undefined) {
    if (!Array.isArray(value.battles)) throw new SaveFormatError(message('save.invalid.battles'));
    for (const battle of value.battles) {
      if (!object(battle) || !Array.isArray(battle.probeShips) || !Array.isArray(battle.drifterShips)) throw new SaveFormatError(message('save.invalid.battle'));
      if (battle.probeShips.length > MAX_SHIPS_PER_SIDE || battle.drifterShips.length > MAX_SHIPS_PER_SIDE) {
        throw new SaveFormatError(message('save.invalid.battle'));
      }
      optionalNumbers(battle, ['id', 'scale', 'unitSize', 'initialClipProbes', 'initialDrifterProbes', 'clipProbes', 'drifterProbes', 'territory', 'leftShips', 'rightShips', 'timer', 'battleClock', 'masterClock', 'endDelay', 'honor'], 'battle');
      if ((battle.name !== undefined && typeof battle.name !== 'string') ||
          (battle.over !== undefined && typeof battle.over !== 'boolean') ||
          (battle.honorApplied !== undefined && typeof battle.honorApplied !== 'boolean') ||
          (battle.result !== undefined && ![null, 'victory', 'defeat'].includes(battle.result as string | null))) throw new SaveFormatError(message('save.invalid.battle'));
      for (const ship of [...battle.probeShips, ...battle.drifterShips]) {
        if (!object(ship) || !['x', 'y', 'vx', 'vy'].every(key => finite(ship[key])) ||
            typeof ship.alive !== 'boolean' || (ship.side !== 'probe' && ship.side !== 'drifter')) {
          throw new SaveFormatError(message('save.invalid.battle.ship'));
        }
        optionalNumbers(ship, ['gx', 'gy', 'framesDead'], 'battle ship');
      }
    }
  }
  validateTournament(value.currentTournament);
  if (![0, 1].includes(value.humanFlag as number)) throw new SaveFormatError(message('save.invalid.game.phase'));
  if (value.investRisk !== undefined && value.investRisk !== 'low' && value.investRisk !== 'med' && value.investRisk !== 'hi') {
    throw new SaveFormatError(message('save.invalid.investment.risk'));
  }
  // Readouts are transient display data, reconstructed from progression on load.
  // Never import their strings or message objects into the live game.
  // Pick known properties; this also drops retired catchUpTicksRemaining debt.
  // Migrations can separately read the few documented legacy aliases.
  return Object.fromEntries(Object.keys(defaults).filter(key => key !== 'readouts' && value[key] !== undefined).map(key => [key, value[key]])) as Partial<GameState>;
}
