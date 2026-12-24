import type { GameRuntime } from '../game/runtime';

const key = 'upc_cloud_link';

// A receipt is valid only for the exact local checkpoint it accompanied.
// A missing save, a rolled-back backup, or a write by a different app
// version must never silently become the source of automatic uploads.
export class SaveLink {
  private receipt: string | null = null;
  revision: string | null = null;
  constructor(public owner: string | null, private storage: Pick<Storage, 'setItem' | 'getItem' | 'removeItem'>, current: string | null) {
    try {
      const receipt = storage.getItem(key);
      if (!receipt || !current) return;
      const split = receipt.indexOf('\n');
      const [player, revision] = JSON.parse(receipt.slice(0, split));
      if (!player || (owner && player !== owner) || !revision || receipt.slice(split + 1) !== current) return;
      this.owner = player;
      this.revision = revision;
      this.receipt = receipt;
    } catch { /* Leave automatic uploads disabled. */ }
  }

  matches() {
    try { return !!this.receipt && this.storage.getItem(key) === this.receipt; }
    catch { return false; }
  }

  advance(revision: string, record: string) {
    const receipt = JSON.stringify([this.owner, revision]) + '\n' + record;
    try {
      this.storage.setItem(key, receipt);
      this.revision = revision;
      this.receipt = receipt;
      return true;
    } catch {
      this.pause();
      return false;
    }
  }

  pause() {
    try { if (this.matches()) this.storage.removeItem(key); }
    catch { /* Stop in this tab even in a locked-down browser. */ }
    this.revision = null;
    this.receipt = null;
  }

  ready(game: GameRuntime) {
    return this.matches() && !game.saveWarning && !game.hasProtectedSave && game.offlineProgress === null;
  }
}
