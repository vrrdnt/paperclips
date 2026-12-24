import { message, type LocalizedText } from '../i18n/message';
import { makeInitialState, type GameState } from './state';
import { normalizeArtifactState } from './artifacts';
import { InvalidRunError, UnsupportedSaveError, isUnsupportedSave, parseSave, serializeSave } from './saveCodec';
import { SaveFormatError } from './saveValidation';

export const SAVE_KEY = 'upc_v2';
export const BACKUP_KEY = 'upc_v2_backup';
const BEFORE_RESTORE = 'upc_before_cloud_restore';
const LEGACY_TIME_KEY = 'upc_v2_saved_at';
const LEGACY_PRESTIGE_KEY = 'upc_v2_prestige';
type StorageAccess = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
interface UpgradeBackup {
  capture(record: string | null, current: () => string | null): void;
  inspect?(): void;
  checkpoint(record: string): void;
  clear(): void;
}
type SaveIntent = 'auto' | 'manual' | 'replace';
type SaveFailure = { ok: false; error: string; detail?: LocalizedText; canExport?: boolean };
export type SaveResult = { ok: true } | SaveFailure;
export interface LoadedGame {
  state: GameState;
  savedAt: number;
  warning?: string;
  warningText?: LocalizedText;
  saveFailure?: SaveFailure;
}

function temporaryGame(saveFailure: SaveFailure): LoadedGame {
  return {
    state: makeInitialState(), savedAt: 0, saveFailure,
    warning: saveFailure.error, warningText: saveFailure.detail,
  };
}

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

  get checkpoint() { return this.validPrimary && !this.saveBlock ? this.observedPrimary : null; }

  get beforeRestore() {
    try { return this.storage().getItem(BEFORE_RESTORE); }
    catch { return null; }
  }

  get protectedRecord() {
    // Only offer a damaged record if neither normal checkpoint opened.
    // A newer version always takes priority, even over a playable backup.
    return this.unsupported ?? (this.preserveUnreadableSave ? this.observedPrimary || this.observedFallback || null : null);
  }

  private get saveBlock(): SaveFailure | undefined {
    if (this.unsupported !== null) return {
      ok: false,
      error: 'Saving paused. This version cannot read your stored game. Download the original and reopen the latest app.',
      detail: this.preserveUnreadableSave ? message('save.otherVersion') : message('save.otherVersionBackup'),
    };
    if (this.preserveUnreadableSave) return {
      ok: false,
      error: 'Saving paused. Your stored game could not be read. It has been preserved. Import a valid save to resume saving.',
      detail: message('save.unreadable'),
    };
  }

  constructor(
    private readonly storage: StorageAccess = () => localStorage,
    private readonly upgrade?: UpgradeBackup,
  ) {}

  private captureUpgrade(record?: string | null) {
    // A failure in the optional copy must never enter load's storage error
    // path and substitute a fresh game for a successfully read checkpoint.
    try {
      if (record === undefined) this.upgrade?.inspect?.();
      else this.upgrade?.capture(record, () => this.storage().getItem(SAVE_KEY));
    } catch { /* Continue with the original. */ }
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
        this.captureUpgrade(this.unsupported === null ? raw : undefined);
        if (key === BACKUP_KEY) {
          return {
            ...loaded, saveFailure: this.saveBlock,
            warning: 'Recovered the previous save because the latest save could not be read.',
            warningText: message('save.recovered.the.previous.save.because.the.latest.save.could'),
          };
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
      const blocked = this.saveBlock;
      if (blocked) {
        this.captureUpgrade();
        return temporaryGame(blocked);
      }
      this.captureUpgrade(null);
      return { state: this.loadLegacyPrestige(), savedAt: 0 };
    } catch {
      // A blocked read can be transient. A later save must still compare
      // both slots before clearing the warning.
      this.captureUpgrade();
      return temporaryGame(this.saveBlock ?? {
        ok: false, error: 'Browser storage is unavailable. Export your game to keep a backup.',
        detail: message('save.browser.storage.is.unavailable.export.your.game.to.keep'),
      });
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

  save(state: GameState, savedAt: number, intent: SaveIntent = 'auto', recovery?: string): SaveResult {
    const blocked = this.saveBlock;
    if (blocked && intent !== 'replace') return blocked;
    try {
      const next = serializeSave(state, savedAt);
      const storage = this.storage();
      // Check before touching either checkpoint, even during pagehide, reset
      // or import. A stale tab can still export its independent in-memory run.
      const previous = storage.getItem(SAVE_KEY);
      if (this.changed(storage, previous)) return changedElsewhere();
      // A single app switch can trigger visibility, freeze and pagehide. Keep
      // the last distinct checkpoint. Explicit Save still checks writability.
      if (next === previous && intent === 'auto' && !recovery) return { ok: true };
      // An explicit import or reset may replace a protected primary. Keep
      // that record for recovery just as we would a readable checkpoint.
      const keepPrimary = this.validPrimary || previous === this.unsupported ||
        (this.preserveUnreadableSave && this.observedFallback === null && !!previous);
      // Cloud restores need an undo copy that ordinary autosave rotation
      // cannot displace. Abort the restore if there is no room for it.
      const undo = recovery ? storage.getItem(BEFORE_RESTORE) : null;
      if (recovery) storage.setItem(BEFORE_RESTORE, recovery);
      try {
        this.writeCheckpoint(storage, keepPrimary ? previous : null, next);
      } catch (error) {
        if (recovery && storage.getItem(BEFORE_RESTORE) === recovery) {
          if (undo === null) storage.removeItem(BEFORE_RESTORE);
          else storage.setItem(BEFORE_RESTORE, undo);
        }
        throw error;
      }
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
    try { this.storage().removeItem(BEFORE_RESTORE); } catch { /* Reset already committed. */ }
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
