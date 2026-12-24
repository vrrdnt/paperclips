import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { pack, unpack } from '../src/cloud/codec';
import { SaveLink } from '../src/cloud/link';
import { AUTONOMY } from '../src/game/autonomy';
import { GamePersistence, SAVE_KEY, BACKUP_KEY } from '../src/game/persistence';
import { GameRuntime } from '../src/game/runtime';
import { parseSave, serializeSave } from '../src/game/saveCodec';
import { makeInitialState } from '../src/game/state';

function harness() {
  const current = serializeSave({ ...makeInitialState(4), clips: 101 }, 5000);
  const copies = new Map([[SAVE_KEY, current], [BACKUP_KEY, 'older']]);
  let failKey = '';
  const storage = {
    getItem: (key: string) => copies.get(key) ?? null,
    setItem: (key: string, raw: string) => {
      if (key === failKey) throw new Error('storage full');
      copies.set(key, raw);
    },
    removeItem: (key: string) => { copies.delete(key); },
  };
  const start = () => {
    const runtime = new GameRuntime(makeInitialState(7), new GamePersistence(() => storage), () => 5000, () => 0);
    runtime.initialize();
    return runtime;
  };
  return { start, storage, current, copies, fail(key: string) { failKey = key; } };
}

describe('cloud checkpoint compatibility', () => {
  it.each(['market', 'swarm', 'fleet'])('preserves every byte of %s, including the offline clock', async name => {
    const raw = readFileSync('tests/fixtures/9d2d39a/' + name + '.json', 'utf8');
    const encoded = await pack(raw);
    expect(encoded.length).toBeLessThan(raw.length);
    const other = await unpack(encoded);
    expect(other.raw).toBe(raw);
    expect(other.savedAt).toBe(parseSave(raw).savedAt);
  });

  it('rejects damaged, incomplete, untimed, future and oversized checkpoints', async () => {
    const { current } = harness();
    const partial = JSON.parse(current);
    delete partial.state.projectFlags;
    for (const raw of [JSON.stringify(partial), current.replace('"version":1', '"version":999'),
      serializeSave(makeInitialState(1), 0), 'invalid']) {
      await expect(unpack(await pack(raw))).rejects.toThrow();
    }
    await expect(unpack('AAAA')).rejects.toThrow();
    await expect(unpack('A'.repeat(180000))).rejects.toThrow(RangeError);
    const expanded = 'a'.repeat(2_097_153);
    await expect(pack(expanded)).rejects.toThrow(RangeError);
    await expect(unpack(gzipSync(expanded).toString('base64'))).rejects.toThrow(RangeError);
  });

  it.each([SAVE_KEY, 'upc_before_cloud_restore'])('leaves all local slots and the live run intact on failure writing %s', key => {
    const { fail, copies, start } = harness();
    copies.set('upc_before_cloud_restore', 'older undo');
    const before = new Map(copies);
    const game = start();
    fail(key);
    expect(game.restoreCheckpoint(serializeSave(makeInitialState(2), 3000))).toBe(false);
    expect(game.state.clips).toBe(101);
    expect(copies).toEqual(before);
  });

  it('keeps the latest live local game across rotations and credits only earned offline ticks once', () => {
    const { start } = harness();
    const game = start();
    game.state.clips = 123;
    const incoming = makeInitialState(5);
    incoming.projectFlags[AUTONOMY.routines] = 1;
    expect(game.restoreCheckpoint(serializeSave(incoming, 4000))).toBe(true);
    expect(game.state.ticks).toBe(incoming.ticks + 100);
    for (let i = 0; i < 3; i++) { game.state.clips++; game.save(); }
    const next = start();
    expect(next.state.ticks).toBe(incoming.ticks + 100);
    expect(next.restoreCheckpoint(next.beforeRestore!)).toBe(true);
    expect(next.state.clips).toBe(123);
    expect(next.resetAll().ok).toBe(true);
    expect(next.beforeRestore).toBeNull();
  });

  it('does not restore over another running tab', () => {
    const { start, copies } = harness();
    const stale = start(), fresh = start();
    fresh.state.clips++;
    fresh.save();
    const before = new Map(copies);
    expect(stale.restoreCheckpoint(serializeSave(makeInitialState(5), 3000))).toBe(false);
    expect(copies).toEqual(before);
  });

  it('resumes uploads only for a matching account and exact checkpoint', () => {
    const { storage, current } = harness();
    const first = new SaveLink('one', storage, current);
    expect(first.advance('a', current)).toBe(true);
    expect(new SaveLink('one', storage, null).revision).toBeNull();
    expect(new SaveLink('two', storage, current).revision).toBeNull();
    expect(new SaveLink('one', storage, current + ' ').revision).toBeNull();
    const second = new SaveLink('one', storage, current);
    expect(second.revision).toBe('a');
    second.advance('b', current);
    expect(first.matches()).toBe(false);
    first.pause();
    expect(second.matches()).toBe(true);
  });
});
