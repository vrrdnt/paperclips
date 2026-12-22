import type { GameState } from '../game/state';

// Arrays contain the longest histories and ship lists. Copy only after the first
// difference, then share all unchanged children with the previous display frame.
function copyArray(items: unknown[], previous: unknown): unknown[] {
  const old = Array.isArray(previous) ? previous : [];
  let copy: unknown[] | undefined = old.length === items.length ? undefined : [];
  for (let i = 0; i < items.length; i++) {
    const next = copyShared(items[i], old[i]);
    if (!copy && !Object.is(next, old[i])) copy = old.slice(0, i);
    if (copy) copy[i] = next;
  }
  return copy ?? old;
}

type Fields = Record<string, unknown>;

function copyShared(value: unknown, previous: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return copyArray(value, previous);

  const fields = value as Fields;
  const old = previous && typeof previous === 'object' && !Array.isArray(previous)
    ? previous as Fields : undefined;
  const keys = Object.keys(fields);
  let unchanged = old !== undefined && Object.keys(old).length === keys.length;
  const result: Fields = {};
  for (const key of keys) {
    const child = copyShared(fields[key], old?.[key]);
    // Imported nested data can contain names inherited from Object.prototype.
    if (key === '__proto__') {
      Object.defineProperty(result, key, { value: child, enumerable: true, writable: true, configurable: true });
    } else {
      result[key] = child;
    }
    if (unchanged && (!Object.is(child, old?.[key]) || (child === undefined && !Object.prototype.hasOwnProperty.call(old, key)))) {
      unchanged = false;
    }
  }
  return unchanged ? old : result;
}

export function createSnapshot(state: GameState, previous?: Readonly<GameState> | null): Readonly<GameState> {
  return copyShared(state, previous) as Readonly<GameState>;
}
