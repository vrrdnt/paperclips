import { gzipSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { saveDatabase } from './saveDatabase';

const db = await saveDatabase();
const accounts = 150;
const reservePerUser = 10_000; // Planning allowance for auth, identities and sessions.
const available = 350_000_000; // 30% of the free database reserved for growth and overhead.
try {
  await db.exec('insert into auth.users select gen_random_uuid() from generate_series(1, ' + accounts + ')');
  const results = [];
  for (const stage of ['market', 'swarm', 'fleet']) {
    const raw = await readFile('tests/fixtures/9d2d39a/' + stage + '.json');
    const payload = gzipSync(raw);
    for (const copies of [1, 9]) {
      await db.exec('truncate private.paperclips_saves');
      await db.query(`insert into private.paperclips_saves
        select id, n, gen_random_uuid(), now(), $1::bytea
        from auth.users cross join generate_series(0, $2::integer - 1) n`, [payload, copies]);
      const { rows } = await db.query<{bytes: number}>(
        "select pg_total_relation_size('private.paperclips_saves')::integer as bytes");
      const perAccount = Math.ceil(rows[0].bytes / accounts);
      results.push({stage, raw: raw.length, gzip: payload.length, copies, perAccount,
        accounts: Math.floor(available / (perAccount + reservePerUser))});
    }
  }
  console.table(results);
} finally {
  await db.close();
}
