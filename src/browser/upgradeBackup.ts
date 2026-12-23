// The first successful database creation owns the original copy. IndexedDB
// serializes upgrades across tabs. An empty store marks a fresh game or a
// deliberate reset, so later launches never re-label a new run as the old one.
const database = 'paperclips-recovery';
const snapshots = 'checkpoints';
const key = 'before-2.0';
const shared = 'shared-session';
const displaced = 'other-save';
const earlier = 'earlier-save';
const reminder = 'recovery-pending';

let connection: IDBDatabase | null = null;
let opening: Promise<IDBDatabase> | null = null;

function connect(original: string | null | undefined) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => {
      // Inspecting an unreadable launch must not mark this as a new game.
      if (original === undefined) {
        request.transaction?.abort();
        return;
      }
      try {
        const store = request.result.createObjectStore(snapshots);
        if (original !== null) store.add(original, key);
      } catch {
        request.transaction?.abort();
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = db.onclose = () => {
        db.close();
        if (connection === db) { connection = null; opening = null; }
      };
      connection = db;
      resolve(db);
    };
  });
}

function open(original: string | null | undefined) {
  if (opening) return opening;
  const attempt = connect(original);
  opening = attempt;
  void attempt.catch(() => { if (opening === attempt) opening = null; });
  return attempt;
}

type Work<T> = (store: IDBObjectStore) => void | (() => T);

// Once connected, start writes synchronously, including on pagehide.
// A read-only probe may open an existing store, but cannot initialize it.
async function access<T>(work: Work<T>, original: string | null = null, mode: IDBTransactionMode = 'readwrite') {
  try {
    const db = connection ?? await open(mode === 'readonly' ? undefined : original);
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(snapshots, mode);
      tx.onabort = () => reject(tx.error);
      try {
        const read = work(tx.objectStore(snapshots));
        tx.oncomplete = () => resolve(read?.() ?? null);
        // Reads may enqueue more work. Commit only write-only transactions.
        if (!read) tx.commit?.();
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } catch {
    // Private browsing, unavailable storage and quota errors cannot block play.
    return null;
  }
}

export interface SavedCopy {
  name: 'recent' | 'other' | 'earlier' | 'original';
  raw: string;
}
type OtherSave = { copies: SavedCopy[]; notify: boolean };
let alternative: OtherSave | null = null;
const listeners = new Set<() => void>();
function publish(save: OtherSave | null) {
  alternative = save;
  for (const listener of listeners) listener();
}

export const getOtherSave = () => alternative;
export function subscribeToOtherSave(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

let possiblyShared = true;
let needsCleanup = true;
let generation = 0;
let checkedSession = false;
let inspectedSession: string | null = null;

// Keep the displaced game plus one prior alternative. The separate original
// copy is never rotated. Both moves commit together or neither does.
function archive(store: IDBObjectStore, saved: string, other: unknown, current?: string | null) {
  if (typeof other === 'string' && other && other !== saved && other !== current) store.put(other, earlier);
  store.put(saved, displaced);
  store.delete(shared);
}

// Older windows can overwrite both localStorage slots. The service worker
// can rule out that risk without sending any save information to it.
export function setSharedSession(value: boolean) { possiblyShared = value; }

// A missing pair is different from a failed read. In the latter case list
// recoverable copies without creating, moving or deleting any of them.
async function capture(record?: string | null, current?: () => string | null) {
  const run = ++generation;
  const inspect = record === undefined;
  checkedSession = false;
  inspectedSession = null;
  const result = await access(store => {
    const other = store.get(displaced);
    const older = store.get(earlier);
    const pending = store.get(reminder);
    const session = store.get(shared);
    const copies: SavedCopy[] = [];
    let notify = false;

    function offer(name: SavedCopy['name'], raw: unknown) {
      if (typeof raw !== 'string' || !raw || raw === record || copies.some(item => item.raw === raw)) return;
      copies.push({ name, raw });
    }

    session.onsuccess = () => {
      const saved = session.result;
      if (typeof saved === 'string' && saved && saved !== record) {
        // A new window might already have saved while IndexedDB opened.
        let same = false;
        try { same = current?.() === saved; } catch { store.transaction.abort(); return; }
        if (!same) {
          offer('recent', saved);
          notify = true;
          if (!inspect) archive(store, saved, other.result, record);
        }
      }
      offer('other', other.result);
      offer('earlier', older.result);
      if (record != null && !pending.result) return;
      // If the ordinary pair disappeared, keep offering a comparison across
      // intervening autosaves until the player gets a chance to review it.
      const before = store.get(key);
      before.onsuccess = () => {
        if (!copies.length) offer('original', before.result);
        if (!copies.length) return;
        notify = true;
        if (!inspect && !pending.result) store.put(true, reminder);
      };
    };
    return () => ({ copies, notify });
  }, record ?? null, inspect ? 'readonly' : 'readwrite');
  if (!result || run !== generation) return;
  checkedSession = !inspect;
  if (inspect && result.copies[0]?.name === 'recent') inspectedSession = result.copies[0].raw;
  if (result.copies.length) publish(result);
}

export const upgradeBackup = {
  capture(record: string | null, current: () => string | null) { void capture(record, current); },
  inspect() { void capture(); },
  checkpoint(record: string) {
    if (!possiblyShared && !needsCleanup) return;
    const protect = possiblyShared;
    needsCleanup = protect;
    void access(store => {
      const write = () => {
        if (protect) store.put(record, shared);
        else store.delete(shared);
      };
      if (checkedSession) return write();
      // A failed or slow opening transaction must not turn a blank
      // autosave into the only remaining copy of a game.
      const other = store.get(displaced);
      const existing = store.get(shared);
      existing.onsuccess = () => {
        if (!checkedSession && existing.result !== undefined) {
          // The player has now committed a valid game. Retire the copy we
          // showed them, never a different window's more recent write.
          if (!inspectedSession || existing.result !== inspectedSession) return;
          archive(store, inspectedSession, other.result);
        }
        write();
        store.transaction.addEventListener('complete', () => {
          checkedSession = true;
          inspectedSession = null;
        });
      };
      return () => null;
    });
  },
  reviewed() {
    if (alternative?.notify) void access(store => { store.delete(reminder); });
  },
  // Keep the outgoing game and the unselected alternative. A comparison
  // never ranks saves by time or clip count.
  keepPrevious(record: string, chosen: string) {
    const retained = alternative?.copies.find(copy =>
      copy.name !== 'original' && copy.raw !== chosen && copy.raw !== record);
    const copies: SavedCopy[] = [{ name: 'other', raw: record }];
    if (retained) copies.push({ name: 'earlier', raw: retained.raw });
    publish({ copies, notify: false });
    void access(store => {
      store.put(record, displaced);
      if (retained) store.put(retained.raw, earlier);
      else store.delete(earlier);
      store.delete(reminder);
    });
  },
  read() {
    return access(store => {
      const request = store.get(key);
      return () => typeof request.result === 'string' ? request.result as string : null;
    }, null, 'readonly');
  },
  clear() {
    generation++;
    checkedSession = true;
    inspectedSession = null;
    publish(null);
    void access(store => { store.clear(); });
  },
};
