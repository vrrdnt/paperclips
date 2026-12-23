import { message } from '../i18n/message';
import type { GameState } from './state';
import { hydrateGameState } from './hydrate';
import { progressError, SaveFormatError } from './saveValidation';

export const SAVE_VERSION = 1;

export class UnsupportedSaveError extends SaveFormatError {
  constructor() { super(message('save.unsupported.save.version')); }
}

export class InvalidRunError extends SaveFormatError {
  constructor() { super(message('save.invalidRun')); }
}

function checkTimestamp(value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new SaveFormatError(message('save.invalid.save.timestamp'));
  }
}

// JSON would quietly turn NaN and infinities into null, even deep inside
// a battle or tournament. Reject them before rotating either checkpoint.
function checkNumber(_key: string, value: unknown): unknown {
  if (typeof value === 'number' && !Number.isFinite(value)) throw new InvalidRunError();
  return value;
}

export function toSaveableState(s: GameState): Omit<GameState, 'readouts'> {
  const { readouts: _readouts, ...saveable } = s;
  return saveable;
}

export function serializeSave(state: GameState, savedAt: number): string {
  checkTimestamp(savedAt);
  if (progressError(state)) throw new InvalidRunError();
  return JSON.stringify({ format: 'paperclips', version: SAVE_VERSION, savedAt, state: toSaveableState(state) }, checkNumber);
}

// Check the outer format independently of the simulation. A version this
// build cannot read can still be a perfectly good save from a later build.
function readRecord(raw: string) {
  const value: unknown = JSON.parse(raw);
  if (value && typeof value === 'object' && 'format' in value &&
      (value.format !== 'paperclips' || !('version' in value) || value.version !== SAVE_VERSION)) {
    throw new UnsupportedSaveError();
  }
  return value;
}

export function isUnsupportedSave(raw: string): boolean {
  try { readRecord(raw); return false; }
  catch (error) { return error instanceof UnsupportedSaveError; }
}

export function parseSave(raw: string): { state: GameState; savedAt: number } {
  const value = readRecord(raw);
  if (value && typeof value === 'object' && 'format' in value) {
    const envelope = value as Record<string, unknown>;
    checkTimestamp(envelope.savedAt);
    return { state: hydrateGameState(envelope.state), savedAt: envelope.savedAt };
  }
  return { state: hydrateGameState(value), savedAt: 0 };
}

// Prefer byte-array Base64 where available. Keep the same UTF-8 format
// without requiring a recent browser or spreading a whole battle into a call.
function encode(bytes: Uint8Array & { toBase64?(): string }): string {
  if (bytes.toBase64) return bytes.toBase64();
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary);
}

function decode(encoded: string): Uint8Array {
  const arrays = Uint8Array as typeof Uint8Array & { fromBase64?(text: string): Uint8Array };
  if (arrays.fromBase64) return arrays.fromBase64(encoded);
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function encodeSaveRecord(raw: string): string {
  return encode(new TextEncoder().encode(raw));
}

export function exportSave(state: GameState): string {
  return encodeSaveRecord(serializeSave(state, 0));
}

export function importSave(encoded: string): GameState {
  try {
    const bytes = decode(encoded.trim());
    return parseSave(new TextDecoder('utf-8', { fatal: true }).decode(bytes)).state;
  } catch (error) {
    if (error instanceof SaveFormatError) throw error;
    throw new SaveFormatError(message('save.invalid.save.string.make.sure.you.copied.the.full'));
  }
}
