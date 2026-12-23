import { makeInitialState, type GameState, type Stock } from '../game/state';
import { battleReport } from './battleReport';

type PanelState = Omit<GameState, 'battles'>;
export type DisplaySnapshot = Readonly<PanelState & { battleReport: ReturnType<typeof battleReport> }>;

// The engine has a fixed set of fields. Enumerate it once, keeping nested
// records (stocks, project flags, messages) dynamic for legacy saves.
const panelKeys = Object.keys(makeInitialState(0)).filter((key): key is keyof PanelState => key !== 'battles');

// Copy histories and logs only after the first difference, then share all
// unchanged children with the previous display frame.
function copyArray<T>(items: T[], previous: unknown, copyItem: (item: T, old?: T) => unknown = copyShared): unknown[] {
  const old = Array.isArray(previous) ? previous : [];
  let copy: unknown[] | undefined = old.length === items.length ? undefined : [];
  for (let i = 0; i < items.length; i++) {
    const next = copyItem(items[i], old[i]);
    if (!copy && !Object.is(next, old[i])) copy = old.slice(0, i);
    if (copy) copy[i] = next;
  }
  return copy ?? old;
}

type Fields = Record<string, unknown>;

// Imported nested data can contain names inherited from Object.prototype.
function setField(target: Fields, key: string, value: unknown): void {
  if (key === '__proto__') {
    Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
  } else {
    target[key] = value;
  }
}

function copyShared(value: unknown, previous: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return copyArray(value, previous);

  const fields = value as Fields;
  const old = previous && typeof previous === 'object' && !Array.isArray(previous)
    ? previous as Fields : {};
  const keys = Object.keys(fields);
  let copy: Fields | undefined = Object.keys(old).length === keys.length ? undefined : {};
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const present = Object.prototype.hasOwnProperty.call(old, key);
    const prior = present ? old[key] : undefined;
    const child = copyShared(fields[key], prior);
    if (!copy) {
      if (present && Object.is(child, prior)) continue;
      // Copy only the verified prefix. The same number of keys does not
      // guarantee the same keys, e.g. when one project replaces another.
      copy = {};
      for (let j = 0; j < i; j++) setField(copy, keys[j], old[keys[j]]);
    }
    setField(copy, key, child);
  }
  return copy ?? old;
}

// Symbols, prices and even complete quotes can repeat. The engine keeps
// each purchase object until it sells. Give that object and its immutable
// display copies the same identity without writing anything into a save.
const holdings = new WeakMap<Stock, number>();
let nextHolding = 0;

export function holdingId(stock: Stock) {
  let id = holdings.get(stock);
  if (id === undefined) {
    id = ++nextHolding;
    holdings.set(stock, id);
  }
  return id;
}

function copyHolding(stock: Stock, old?: Stock) {
  const id = holdingId(stock);
  const next = copyShared(stock, old && holdingId(old) === id ? old : undefined) as Stock;
  if (next !== old) holdings.set(next, id);
  return next;
}

export function createSnapshot(state: GameState, previous?: DisplaySnapshot | null): DisplaySnapshot {
  const report = copyShared(battleReport(state), previous?.battleReport);
  const frame: Fields = { battleReport: report };
  let changed = report !== previous?.battleReport;
  for (const key of panelKeys) {
    const prior = previous?.[key];
    const next = key === 'stocks' ? copyArray(state.stocks, prior, copyHolding) : copyShared(state[key], prior);
    frame[key] = next;
    if (!Object.is(next, prior)) changed = true;
  }
  return previous && !changed ? previous : frame as DisplaySnapshot;
}
