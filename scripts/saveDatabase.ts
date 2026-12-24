import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';

// Real PostgreSQL with just the Supabase identity boundary stubbed out.
// No credentials or hosted connections for tests or capacity estimates.
export async function saveDatabase() {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create table auth.sessions (id uuid primary key, user_id uuid, created_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$
      select current_setting('request.jwt.claim.sub', true)::uuid;
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$
      select jsonb_build_object('session_id', current_setting('request.session', true));
    $$;
    grant usage on schema auth to authenticated;
  `);
  await db.exec(await readFile('supabase/migrations/20261224000100_cloud_saves.sql', 'utf8'));
  return db;
}
