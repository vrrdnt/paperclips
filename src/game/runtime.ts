import { upgradeBackup } from '../browser/upgradeBackup';
import { G, makeInitialState, type GameState } from './state';
import { ACTIVE_FRAME_GAP_MS, BACKGROUND_FRAME_GAP_MS, GameEngine } from './engine';
import { formatFailure, GamePersistence, makeNextRun, type SaveResult } from './persistence';
import { encodeSaveRecord, importSave, exportSave, parseCheckpoint, serializeSave } from './saveCodec';
import { SaveFormatError } from './saveValidation';
import { hydrateGameState } from './hydrate';
import { updateProjects } from './projects';
import { displayMessage } from './messages';
import { AutonomousCycle } from './offline';
import type { LocalizedText } from '../i18n/message';

type Listener = (state: GameState, replaced: boolean) => void;
type CheckpointListener = (record: string, intent: 'auto' | 'manual' | 'replace') => void;

/** Application boundary: all commands, replacements, clock accounting and saves. */
export class GameRuntime {
  private readonly engine: GameEngine;
  private initialized = false;
  private paused = false;
  private backgroundRunning = false;
  private lastSavedAt = 0;
  private listeners = new Set<Listener>();
  private checkpoints = new Set<CheckpointListener>();
  private saveFailure: Extract<SaveResult, { ok: false }> | null = null;
  private pausedAt = 0;
  private offlineCycle: AutonomousCycle | null = null;

  constructor(
    readonly state: GameState,
    private readonly persistence = new GamePersistence(),
    private readonly now: () => number = Date.now,
    private readonly budgetClock: () => number = () => performance.now(),
  ) {
    this.engine = new GameEngine(state, this.now(), budgetClock);
  }

  initialize(active = true): void {
    if (this.initialized) return;
    this.initialized = true;
    this.paused = !active;
    const loaded = this.persistence.load();
    this.saveFailure = loaded.saveFailure ?? null;
    // A legacy checkpoint can fall between worlds. The outgoing run's
    // elapsed time and commands do not belong to the new one.
    if (loaded.state.resetFlag === 1) {
      this.replace(loaded.state, 'prestige', loaded.warningText ?? loaded.warning);
      return;
    }
    Object.assign(this.state, loaded.state);
    const now = this.now();
    this.engine.resetClock(now);
    this.lastSavedAt = now;
    this.pausedAt = loaded.savedAt || now;
    updateProjects(this.state);
    if (active) this.beginAutonomousCycle(loaded.savedAt ? now - loaded.savedAt : 0);
    if (loaded.warning) displayMessage(this.state, loaded.warningText ?? loaded.warning);
    this.publish(true);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  publish(replaced = false): void {
    for (const listener of this.listeners) listener(this.state, replaced);
  }

  /** Browser visibility changes the timer allowance, not whether gameplay runs. */
  setBackgroundRunning(background: boolean): void {
    if (this.backgroundRunning === background) return;
    // Account the final throttled interval before restoring the visible limit.
    if (this.initialized && !this.paused) this.step();
    this.backgroundRunning = background;
  }

  private get frameGapMs(): number {
    return this.backgroundRunning ? BACKGROUND_FRAME_GAP_MS : ACTIVE_FRAME_GAP_MS;
  }

  get hasPendingWork(): boolean { return this.offlineCycle !== null || this.engine.hasPendingTicks; }

  get saveWarning() { return this.saveFailure?.detail ?? this.saveFailure?.error ?? null; }
  get canExport() { return this.saveFailure?.canExport !== false; }
  get hasProtectedSave() { return this.persistence.protectedRecord !== null; }
  get checkpoint() { return this.persistence.checkpoint; }
  get beforeRestore() { return this.persistence.beforeRestore; }

  onCheckpoint(listener: CheckpointListener) {
    this.checkpoints.add(listener);
    return () => { this.checkpoints.delete(listener); };
  }

  private committed(intent: Parameters<CheckpointListener>[1]) {
    const record = this.checkpoint;
    if (record) for (const listener of this.checkpoints) {
      try { listener(record, intent); } catch { /* Local storage already succeeded. */ }
    }
  }

  checkForSaveConflict(key: string | null): void {
    const conflict = this.persistence.checkForConflict(key);
    if (conflict) this.reportSaveError(conflict);
  }

  exportProtectedSave(): string | null {
    const raw = this.persistence.protectedRecord;
    return raw === null ? null : encodeSaveRecord(raw);
  }

  step(): void {
    if (this.paused) return;
    if (this.offlineCycle) { this.advanceAutonomousCycle(); return; }
    const now = this.now();
    if (this.engine.gapExceeded(now, this.frameGapMs)) {
      this.beginAutonomousCycle(now - this.engine.simulatedAt);
      return;
    }
    this.engine.advance(now, 12, this.frameGapMs);
    if (this.completeReset()) return;
    // Rebase the checkpoint as well if the system clock moves backwards.
    if (now < this.lastSavedAt || now - this.lastSavedAt >= 2500) this.save();
  }

  pause(): void {
    if (this.paused) return;
    const now = this.now();
    if (!this.offlineCycle && !this.engine.gapExceeded(now, this.frameGapMs)) {
      this.engine.advance(now, 12, this.frameGapMs);
    }
    this.paused = true;
    // Save the time represented by actual ticks, including when closing partway
    // through a throttled batch or after a suspension with no earlier event.
    this.pausedAt = this.offlineCycle ? now : this.engine.simulatedAt;
    this.engine.resetClock(now);
    this.save();
    this.publish();
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    if (this.offlineCycle) this.advanceAutonomousCycle();
    else this.beginAutonomousCycle(this.now() - this.pausedAt);
  }

  act<Args extends unknown[], Result>(action: (s: GameState, ...args: Args) => Result, ...args: Args): Result | undefined {
    if (this.paused || this.offlineCycle || this.completeReset()) return;
    this.step();
    if (this.hasPendingWork) return;
    const result = action(this.state, ...args);
    if (this.completeReset()) return result;
    updateProjects(this.state);
    this.publish();
    return result;
  }

  save(intent: 'auto' | 'manual' = 'auto'): SaveResult {
    const reset = this.completeReset();
    if (reset) return reset;
    const now = this.now();
    // Saving while hidden must not erase the start of the absence. During a
    // reconciliation save only earned progress; a reload discards unfinished work.
    const checkpoint = this.paused ? this.pausedAt : this.offlineCycle ? now : this.engine.simulatedAt;
    const result = this.persistence.save(this.state, checkpoint, intent);
    this.lastSavedAt = now;
    this.reportSaveError(result);
    if (result.ok) this.committed(intent);
    return result;
  }

  export(): string {
    this.completeReset();
    return exportSave(this.state);
  }

  tryExport(): string | null {
    try {
      return this.export();
    } catch (error) {
      if (!(error instanceof SaveFormatError)) throw error;
      this.reportSaveError(formatFailure(error));
      return null;
    }
  }

  import(encoded: string): SaveResult {
    // Decode/validate/persist first. A failure leaves the live game untouched.
    return this.replace(importSave(encoded));
  }

  loadStage(data: unknown): SaveResult { return this.replace(hydrateGameState(data)); }

  restoreCheckpoint(raw: string): boolean {
    if (this.paused || this.offlineCycle || this.saveWarning || this.hasProtectedSave) return false;
    const { state, savedAt } = parseCheckpoint(raw);
    const next = state.resetFlag === 1 ? makeNextRun(state) : state;
    updateProjects(next);
    const now = this.now();
    const previous = serializeSave(this.state, this.engine.simulatedAt);
    // Never use the forced import path for a cloud transfer.
    const result = this.persistence.save(next, now, 'auto', previous);
    if (!result.ok) { this.reportSaveError(result); return false; }
    this.committed('replace');
    this.install(next, now);
    if (state.resetFlag !== 1) this.beginAutonomousCycle(now - savedAt);
    return true;
  }

  resetAll(): SaveResult {
    const result = this.replace(makeInitialState());
    if (result.ok) this.persistence.forgetPreviousRuns();
    return result;
  }

  private completeReset(): SaveResult | undefined {
    if (this.state.resetFlag !== 1) return;
    return this.replace(this.state, 'prestige');
  }

  private replace(candidate: GameState, reason: 'manual' | 'prestige' = 'manual', warning?: LocalizedText): SaveResult {
    // Resolve prestige before the first write, even for an imported checkpoint.
    // A failed import must leave the live game intact. Earned prestige stays playable.
    const next = candidate.resetFlag === 1 ? makeNextRun(candidate) : candidate;
    if (warning) displayMessage(next, warning);
    updateProjects(next);
    const checkpoint = this.now();
    // Starting an earned run is automatic, including on first launch.
    // Only a deliberate import or reset may replace a protected record.
    const result = this.persistence.save(next, checkpoint, reason === 'manual' ? 'replace' : 'auto');
    if (result.ok) this.committed(reason === 'manual' ? 'replace' : 'auto');
    if (result.ok || reason === 'prestige') this.install(next, checkpoint);
    if (!result.ok) this.reportSaveError(result);
    return result;
  }

  private install(next: GameState, checkpoint: number): void {
    Object.assign(this.state, next);
    // Synchronous storage can take several milliseconds. Using a new timestamp
    // here would rotate the backup again on an immediate visibility save.
    this.engine.resetClock(checkpoint);
    this.lastSavedAt = checkpoint;
    this.pausedAt = checkpoint;
    this.offlineCycle = null;
    this.saveFailure = null;
    this.publish(true);
  }

  private reportSaveError(result: SaveResult): void {
    if (result.ok) {
      if (this.saveFailure) {
        this.saveFailure = null;
        this.publish();
      }
      return;
    }
    if (result.error === this.saveFailure?.error) return;
    this.saveFailure = result;
    displayMessage(this.state, result.detail ?? result.error);
    this.publish();
  }

  get offlineProgress(): number | null { return this.offlineCycle?.progress ?? null; }

  private beginAutonomousCycle(elapsedMs: number): void {
    const cycle = new AutonomousCycle(this.state, elapsedMs, this.budgetClock);
    this.engine.resetClock(this.now());
    if (cycle.totalTicks === 0) return;
    this.offlineCycle = cycle;
    this.advanceAutonomousCycle();
  }

  private advanceAutonomousCycle(): void {
    const cycle = this.offlineCycle;
    if (!cycle) return;
    if (cycle.advance()) {
      cycle.report();
      this.offlineCycle = null;
      updateProjects(this.state);
      this.engine.resetClock(this.now());
      this.save();
    }
    this.publish();
  }
}

export const game = new GameRuntime(G, new GamePersistence(undefined, upgradeBackup));
