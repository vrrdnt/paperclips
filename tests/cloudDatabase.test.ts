import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { gzipSync } from 'node:zlib';
import { randomUUID } from 'node:crypto';
import { saveDatabase } from '../scripts/saveDatabase';

let db: Awaited<ReturnType<typeof saveDatabase>>;
let alice: string;
let bob: string;
const session = randomUUID();
const payload = gzipSync('test checkpoint').toString('base64');

async function scalar<T>(sql: string, args: unknown[] = []) {
  return (await db.query<{value: T}>('select ' + sql + ' as value', args)).rows[0].value;
}
async function login(id: string) {
  await db.exec('reset role; set role authenticated');
  await scalar("set_config('request.jwt.claim.sub', $1, false)", [id]);
  await scalar("set_config('request.session', $1, false)", [session]);
}
const write = (expected: string | null, replacing = false, encoded = payload) =>
  scalar<string | null>('clip_write($1, $2, $3)', [expected, encoded, replacing]);
const versions = () => scalar<{revision: string; slot: number}[]>('clip_versions()');
const read = (revision: string) => scalar<string | null>('clip_read($1)', [revision]);

beforeAll(async () => {
  db = await saveDatabase();
}, 30_000);
beforeEach(async () => {
  await db.exec('reset role');
  alice = randomUUID();
  bob = randomUUID();
  await db.query('insert into auth.users values ($1), ($2)', [alice, bob]);
});
afterAll(async () => { await db?.close(); });

it('rejects anonymous access and keeps stale writes and other accounts out', async () => {
  await db.exec('set role anon');
  await expect(versions()).rejects.toThrow(/permission denied/);
  await expect(write(null)).rejects.toThrow(/permission denied/);
  await login(alice);
  await expect(db.exec('delete from private.paperclips_saves')).rejects.toThrow(/permission denied/);
  const first = (await write(null))!;
  expect(first).toBeTruthy();
  expect(await read(first)).toBe(payload);
  expect(await write(null)).toBeNull();
  await login(bob);
  expect(await read(first)).toBeNull();
  expect(await versions()).toEqual([]);
  expect(await scalar('(select count(*)::int from private.paperclips_saves)')).toBe(0);
  expect(await write(first)).toBeNull();
  await login(alice);
  await expect(write(first, true, 'invalid!')).rejects.toThrow();
  await expect(write(first, true, 'a'.repeat(175000))).rejects.toThrow();
  expect(await versions()).toHaveLength(1);
  const second = await write(first, true);
  expect(await write(first, true)).toBeNull();
  expect((await versions()).map(v => v.revision)).toEqual([second, first]);
  expect(await read(first)).toBe(payload);
});

it('retains at most seven prior days and the most recent same-day overwrite', async () => {
  await login(bob);
  let current = (await write(null))!;
  for (let day = 10; day > 0; day--) {
    await db.exec('reset role');
    await db.query("update private.paperclips_saves set received_at = now() - $1 * interval '1 day' where revision = $2",
      [day, current]);
    await login(bob);
    current = (await write(current))!;
  }
  const replaced = current;
  current = (await write(current, true))!;
  current = (await write(current))!;
  const history = await versions();
  expect(history).toHaveLength(9);
  expect(history[0].revision).toBe(current);
  expect(history[1].revision).toBe(replaced);
});

it('requires a recent matching session to delete just the caller and their backups', async () => {
  await db.query("insert into auth.sessions values ($1, $2, now() - interval '1 hour')", [session, alice]);
  await login(bob);
  const other = (await write(null))!;
  await login(alice);
  const own = (await write(null))!;
  await write(own, true);
  expect(await scalar('clip_delete_account()')).toBe(false);
  await db.exec('reset role; update auth.sessions set created_at = now()');
  await login(bob);
  expect(await scalar('clip_delete_account()')).toBe(false);
  await login(alice);
  expect(await scalar('clip_delete_account()')).toBe(true);
  expect(await read(own)).toBeNull();
  await expect(write(null)).rejects.toThrow(/foreign key/);
  await login(bob);
  expect(await read(other)).toBe(payload);
});
