// The first successful database creation owns the original copy. IndexedDB
// serializes upgrades across tabs. An empty store marks a fresh game or a
// deliberate reset, so later launches never re-label a new run as the old one.
const database = 'paperclips-recovery';
const snapshots = 'checkpoints';
const key = 'before-2.0';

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
    request.onsuccess = () => resolve(request.result);
  });
}

// Keep this copy outside the quota used by the two localStorage saves.
// It is optional. Opening, saving and resetting the game never wait for it.
async function access(action: 'capture' | 'read' | 'clear', original: string | null = null) {
  try {
    const db = await connect(original);
    try {
      if (action === 'capture') return null;
      return await new Promise<string | null>((resolve, reject) => {
        const tx = db.transaction(snapshots, action === 'read' ? 'readonly' : 'readwrite');
        const store = tx.objectStore(snapshots);
        const request = action === 'read' ? store.get(key) : store.delete(key);
        tx.oncomplete = () => resolve(typeof request.result === 'string' ? request.result : null);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    // IndexedDB may be unavailable, blocked by privacy settings or full.
    return null;
  }
}

export const upgradeBackup = {
  capture(record: string | null) { void access('capture', record); },
  read() { return access('read'); },
  clear() { void access('clear'); },
};
