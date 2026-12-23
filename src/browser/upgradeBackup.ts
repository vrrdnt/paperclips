// The first successful database creation owns the original copy. IndexedDB
// serializes upgrades across tabs. An empty store marks a fresh game or a
// deliberate reset, so later launches never re-label a new run as the old one.
const database = 'paperclips-recovery';
const snapshots = 'checkpoints';
const key = 'before-2.0';
const shared = 'shared-session';
const displaced = 'other-save';

let connection: IDBDatabase | null = null;
let opening: Promise<IDBDatabase> | null = null;

function connect(original: string | null) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => {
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
        connection = null;
        opening = null;
      };
      connection = db;
      resolve(db);
    };
  });
}

type Work = (store: IDBObjectStore) => void | (() => unknown);

// These copies are optional and use a separate quota from localStorage.
// Once connected, start writes synchronously, including on pagehide.
async function access(work: Work, original: string | null = null, mode: IDBTransactionMode = 'readwrite') {
  try {
    const db = connection ?? await (opening ??= connect(original));
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(snapshots, mode);
      const read = work(tx.objectStore(snapshots));
      tx.oncomplete = () => {
        const value = read?.();
        resolve(typeof value === 'string' ? value : null);
      };
      tx.onabort = () => reject(tx.error);
      // Chromium can discard a write if a tab closes before its next task.
      // Reads may enqueue more work, so commit only write-only transactions.
      if (!read) tx.commit?.();
    });
  } catch {
    // Private browsing, unavailable storage and quota errors cannot block play.
    return null;
  }
}

type OtherSave = { record: string; notify: boolean };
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

// Older windows can overwrite both localStorage slots. The service worker
// can rule out that risk without sending any save information to it.
export function setSharedSession(value: boolean) { possiblyShared = value; }

async function capture(record: string | null, current: () => string | null) {
  const run = ++generation;
  let notify = false;
  const found = await access(store => {
    const other = store.get(displaced);
    const recent = store.get(shared);
    recent.onsuccess = () => {
      const saved = recent.result;
      if (!record || typeof saved !== 'string' || saved === record) return;
      // Another updated window may have saved while IndexedDB was opening.
      try { if (current() === saved) return; } catch { return; }
      // A tab running an earlier release may have replaced both slots.
      // Never pick a winner by clip count or by the device clock.
      store.put(saved, displaced);
      store.delete(shared);
      notify = true;
    };
    return () => notify ? recent.result : other.result;
  }, record);
  if (run === generation && found && found !== record) publish({ record: found, notify });
}

export const upgradeBackup = {
  capture(record: string | null, current: () => string | null) { void capture(record, current); },
  checkpoint(record: string) {
    // On a single-window launch, retire the previous session's temporary
    // checkpoint on the first write. No further database work on autosave.
    if (!possiblyShared && !needsCleanup) return;
    const protect = possiblyShared;
    needsCleanup = protect;
    void access(store => {
      if (protect) store.put(record, shared);
      else store.delete(shared);
    });
  },
  // A successful swap leaves the outgoing game available for another
  // comparison, even after subsequent saves rotate the localStorage pair.
  keepPrevious(record: string) {
    publish({ record, notify: false });
    void access(store => { store.put(record, displaced); });
  },
  read() {
    return access(store => {
      const request = store.get(key);
      return () => request.result;
    }, null, 'readonly');
  },
  clear() {
    generation++;
    publish(null);
    void access(store => { store.clear(); });
  },
};
