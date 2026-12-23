import { message, type LocalizedText } from '../i18n/message';
import { makeInitialState, type GameState } from './state';
import { normalizeArtifactState } from './artifacts';
import { InvalidRunError, UnsupportedSaveError, isUnsupportedSave, parseSave, serializeSave } from './saveCodec';
import { SaveFormatError } from './saveValidation';

export const SAVE_KEY = 'upc_v2';
export const BACKUP_KEY = 'upc_v2_backup';
const LEGACY_TIME_KEY = 'upc_v2_saved_at';
const LEGACY_PRESTIGE_KEY = 'upc_v2_prestige';
type StorageAccess = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
interface UpgradeBackup {
  capture(record: string | null, current: () => string | null): void;
  checkpoint(record: string): void;
  clear(): void;
}
type SaveIntent = 'auto' | 'manual' | 'replace';
export type SaveResult = { ok: true } | { ok: false; error: string; detail?: LocalizedText; canExport?: boolean };
export interface LoadedGame { state: GameState; savedAt: number; warning?: string; warningText?: LocalizedText }

export function formatFailure(error: SaveFormatError): SaveResult {
  return { ok: false, error: error.message, detail: error.localized, canExport: !(error instanceof InvalidRunError) };
}

function changedElsewhere() {
  return {
    ok: false as const,
    error: 'The save changed outside this tab. Export this tab’s progress before reloading.',
    detail: message('save.changedElsewhere'),
  };
}

/** Browser storage is isolated here; the engine never saves or reads the clock. */
export class GamePersistence {
  private observedPrimary: string | null = null;
  private observedFallback: string | null = null;
  private validPrimary = false;
  private preserveUnreadableSave = false;
  private unsupported: string | null = null;

  get protectedRecord() { return this.unsupported; }

  get versionConflict() {
    if (this.unsupported === null) return null;
    return {
      ok: false as const,
      error: 'Saving paused. This version cannot read your stored game. Download the original and reopen the latest app.',
      detail: this.preserveUnreadableSave ? message('save.otherVersion') : message('save.otherVersionBackup'),
    };
  }

  constructor(
    private readonly storage: StorageAccess = () => localStorage,
    private readonly upgrade?: UpgradeBackup,
  ) {}

  private captureUpgrade(record: string | null) {
    // A failure in the optional copy must never enter load's storage error
    // path and substitute a fresh game for a successfully read checkpoint.
    try { this.upgrade?.capture(record, () => this.storage().getItem(SAVE_KEY)); } catch { /* Continue with the original. */ }
  }

  load(): LoadedGame {
    this.unsupported = null;
    this.observedPrimary = null;
    this.observedFallback = null;
    this.validPrimary = false;
    this.preserveUnreadableSave = false;
    try {
      const storage = this.storage();
      for (const key of [SAVE_KEY, BACKUP_KEY]) {
        const raw = storage.getItem(key);
        if (key === SAVE_KEY) this.observedPrimary = raw;
        else this.observedFallback = raw;
        if (raw === null) continue;
        let loaded: LoadedGame;
        try {
          loaded = parseSave(raw);
        } catch (error) {
          if (error instanceof UnsupportedSaveError) this.unsupported ??= raw;
          this.preserveUnreadableSave = true;
          continue;
        }
        this.preserveUnreadableSave = false;
        // Capture the original bytes, before a pending new run, offline
        // progress or a migration can trigger the first checkpoint.
        if (this.unsupported === null) this.captureUpgrade(raw);
        if (key === BACKUP_KEY) {
          return { ...loaded, warning: 'Recovered the previous save because the latest save could not be read.', warningText: message('save.recovered.the.previous.save.because.the.latest.save.could') };
        }
        this.validPrimary = true;
        if (!loaded.savedAt) {
          try {
            const legacyTime = Number(storage.getItem(LEGACY_TIME_KEY));
            if (Number.isFinite(legacyTime) && legacyTime > 0) loaded.savedAt = legacyTime;
          } catch { /* Optional legacy metadata cannot invalidate the game. */ }
        }
        return loaded;
      }
      const conflict = this.versionConflict;
      if (conflict) return { state: makeInitialState(), savedAt: 0, warning: conflict.error, warningText: conflict.detail };
      if (!this.preserveUnreadableSave) {
        this.captureUpgrade(null);
        return { state: this.loadLegacyPrestige(), savedAt: 0 };
      }
      return { state: makeInitialState(), savedAt: 0, warning: 'Your saved game could not be read. It has been preserved. Import a valid save or reset to resume saving.', warningText: message('save.your.saved.game.could.not.be.read.it.has') };
    } catch {
      return { state: makeInitialState(), savedAt: 0, warning: 'Browser storage is unavailable. Export your game to keep a backup.', warningText: message('save.browser.storage.is.unavailable.export.your.game.to.keep') };
    }
  }

  private changed(storage: ReturnType<StorageAccess>, primary: string | null) {
    return primary !== this.observedPrimary ||
      (!this.validPrimary && storage.getItem(BACKUP_KEY) !== this.observedFallback);
  }

  // Storage events are asynchronous. Verify the live slots, since a queued
  // event may describe a change that has already been rolled back.
  checkForConflict(key: string | null) {
    if (key !== null && key !== SAVE_KEY && (this.validPrimary || key !== BACKUP_KEY)) return null;
    if (this.unsupported !== null || this.preserveUnreadableSave) return null;
    try {
      const storage = this.storage();
      if (this.changed(storage, storage.getItem(SAVE_KEY))) return changedElsewhere();
    } catch { /* An explicit save will report storage access failures. */ }
    return null;
  }

  save(state: GameState, savedAt: number, intent: SaveIntent = 'auto'): SaveResult {
    const conflict = this.versionConflict;
    if (conflict && intent !== 'replace') return conflict;
    if (this.preserveUnreadableSave && intent !== 'replace') return { ok: false, error: 'The unreadable save is preserved. Import a valid save or reset before saving.', detail: message('save.the.unreadable.save.is.preserved.import.a.valid.save') };
    try {
      const next = serializeSave(state, savedAt);
      const storage = this.storage();
      // Check before touching either checkpoint, even during pagehide, reset
      // or import. A stale tab can still export its independent in-memory run.
      const previous = storage.getItem(SAVE_KEY);
      if (this.changed(storage, previous)) return changedElsewhere();
      // A single app switch can trigger visibility, freeze and pagehide. Keep
      // the last distinct checkpoint. Explicit Save still checks writability.
      if (next === previous && intent === 'auto') return { ok: true };
      // An explicit import or reset may replace a protected primary. Keep
      // that record for recovery just as we would a readable checkpoint.
      this.writeCheckpoint(storage, this.validPrimary || previous === this.unsupported ? previous : null, next);
      this.observedPrimary = next;
      this.observedFallback = this.validPrimary ? previous : null;
      this.unsupported = null;
      this.validPrimary = true;
      this.preserveUnreadableSave = false;
      try { this.upgrade?.checkpoint(next); } catch { /* The normal save already succeeded. */ }
      return { ok: true };
    } catch (error) {
      if (error instanceof SaveFormatError) return formatFailure(error);
      return { ok: false, error: 'Game could not be saved. Browser storage may be full or unavailable. Export a backup.', detail: message('save.game.could.not.be.saved.browser.storage.may.be') };
    }
  }

  private writeCheckpoint(storage: ReturnType<StorageAccess>, previous: string | null, next: string): void {
    if (previous === null || previous === next) {
      storage.setItem(SAVE_KEY, next);
      return;
    }
    const backup = storage.getItem(BACKUP_KEY);
    // A rollback can also leave the newer version in the backup slot.
    // Avoid parsing checkpoints we just rotated from a validated primary.
    if (backup !== null && (!this.validPrimary || backup !== this.observedFallback) && isUnsupportedSave(backup)) {
      storage.setItem(SAVE_KEY, next);
      return;
    }
    storage.setItem(BACKUP_KEY, previous);
    try {
      // State and timestamp are written atomically in the same record.
      storage.setItem(SAVE_KEY, next);
    } catch (error) {
      // Quota can run out between the two writes. Restore only our own
      // rotation, and leave a concurrent writer's checkpoints alone.
      if (storage.getItem(SAVE_KEY) === previous && storage.getItem(BACKUP_KEY) === previous) {
        if (backup === null) storage.removeItem(BACKUP_KEY);
        else storage.setItem(BACKUP_KEY, backup);
      }
      throw error;
    }
  }

  forgetPreviousRuns(): void {
    try { this.upgrade?.clear(); } catch { /* The reset is already committed. */ }
    try { this.storage().removeItem(LEGACY_PRESTIGE_KEY); } catch { /* Main save already contains the new state. */ }
  }

  private loadLegacyPrestige(): GameState {
    const fresh = makeInitialState();
    try {
      const value = JSON.parse(this.storage().getItem(LEGACY_PRESTIGE_KEY) || 'null');
      if (value && typeof value === 'object') {
        fresh.prestigeU = Number.isFinite(value.u) ? Math.max(0, Math.floor(value.u)) : 0;
        fresh.prestigeS = Number.isFinite(value.s) ? Math.max(0, Math.floor(value.s)) : 0;
        for (const key of ['completedMapCells', 'collectedArtifacts', 'activeArtifacts', 'usedArtifactTriggers'] as const) {
          if (Array.isArray(value[key]) && value[key].every((v: unknown) => typeof v === 'string')) fresh[key] = value[key];
        }
        normalizeArtifactState(fresh);
      }
    } catch { /* No usable legacy prestige. */ }
    return fresh;
  }
}

export function makeNextRun(previous: GameState): GameState {
  const fresh = makeInitialState();
  fresh.prestigeU = previous.prestigeU;
  fresh.prestigeS = previous.prestigeS;
  // Both activation bonuses and investment bonuses refresh per run. Their
  // usage is still saved during a run, so reloading cannot grant another use.
  for (const key of ['completedMapCells', 'collectedArtifacts', 'activeArtifacts'] as const) {
    fresh[key] = [...previous[key]];
  }
  normalizeArtifactState(fresh);
  return fresh;
}
