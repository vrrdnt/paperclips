# Optional cloud saves

The local game starts immediately with or without a network connection. Without
the two public Supabase settings, the cloud menu stays hidden. With them,
guests still make no Supabase requests. The auth client loads when a player
opens the menu, returns from Google or already has a session on this device.

## Set up a deployment

1. Create a Supabase project. Apply [the migration](../supabase/migrations/20261224062338_cloud_saves.sql)
   once through the SQL editor or Supabase CLI. Keep `private` out of the exposed schemas.
2. Copy [.env.example](../.env.example) to `.env.development.local` or supply
   the same settings to the target build. Use the project HTTPS URL without a
   trailing slash and a [publishable key](https://supabase.com/docs/guides/api/api-keys).
   Vite exposes client settings to visitors. Keep secret keys, service roles,
   SMTP credentials and OAuth secrets out of the app.
3. For [email codes](https://supabase.com/docs/guides/auth/auth-email-passwordless),
   include `{{ .Token }}` in both **Confirm sign up** and **Magic link or OTP**.
   Enable `VITE_SUPABASE_EMAIL_OTP=true`. The default mailer is for team testing.
   Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
   and appropriate authentication rate limits before inviting public players.
4. For [Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google),
   set the Google credentials in Supabase, register the Supabase callback with
   Google, and allowlist the exact app return URL ending in `/?clip-login=1`
   in Supabase. Enable `VITE_SUPABASE_GOOGLE=true`. The client uses PKCE.
5. Run `npm run check` and `npm run test:production`. Exercise two different
   browser profiles with a test account before rollout. Review the privacy
   pages, Play Data safety answers and account deletion URL for the deployment.

The official Vercel production build from `master` and the `feature/cloud-saves`
preview share the public Supabase client configuration in `vite.config.ts`.
Email codes use the SMTP provider configured in Supabase. The two sites have
separate browser storage. Sign in on the new site and compare saves before
choosing a transfer. Other builds require explicit configuration.

## What can replace a game

- The local save, fallback, pre-update backup and portable export stay in their
  existing formats. Sign-in alone only allows comparison. A manual backup
  carries the clock used by normal offline progress. No credentials go in it.
- Loading a checked cloud save first preserves current live progress in
  `upc_before_cloud_restore`. **Restore previous device save** swaps it back.
  Storage errors, newer versions or a conflicting tab stop the transfer.
- Players can opt into uploads after a transfer. While playing, the app checks
  once per minute, on manual Save and when reconnecting. It sends a changed
  checkpoint and receives only a revision. It checks version metadata on
  resume. Opening the dialog pauses background writes and requests the
  selected copy. Loading a historical copy, importing, resetting, signing out
  or choosing Pause disconnects automatic uploads.
- The local link receipt must match the signed-in account and exact local
  checkpoint. A server-side revision comparison covers simultaneous writes,
  including first saves. If the remote changed, compare the games explicitly.
  No timestamp or clip-count tie breaker is used.
- The database uses [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
  and checks the caller from the authenticated session. Only the restricted
  functions can write. **Account options → Delete cloud account** requires
  a login within ten minutes and removes the caller and their cloud history.
  Local play continues. See [account deletion](../public/privacy.html#cloud).

## Storage budget

Run `npm run benchmark:saves` to reproduce the estimates. The script uses a
local PostgreSQL instance in memory, 150 synthetic players per scenario and
the repository's compatibility fixtures. It measures the table, indexes and
out-of-line data with `pg_total_relation_size`. No player data is uploaded.

| Fixture | JSON bytes | Gzip bytes | Players with one save | Players with full history |
| --- | ---: | ---: | ---: | ---: |
| Market | 6,280 | 2,467 | 26,144 | 9,464 |
| Swarm | 6,017 | 2,438 | 26,144 | 9,464 |
| Fleet | 61,275 | 15,284 | 12,840 | 2,173 |

These are planning estimates. They assume 350 MB usable out of 500 MB and
10 KB per player for authentication and sessions. The 30% reserve covers
system data, churn and growth. Actual activity, especially battle history,
can change capacity. Full history means the current save, up to seven prior
UTC days of play and one additional same-day overwrite. A first write on a
new day archives the previous day's last save. An idle account keeps its
copies until they rotate or the account is deleted.

Gzip preserves the complete versioned JSON, including simulation state and
the timestamp. Only the API transfer uses base64. PostgreSQL stores binary
`bytea`. The limits are 128 KiB compressed and 2 MiB after expansion. Larger
games can keep playing, saving locally and downloading backups.

[Supabase Free](https://supabase.com/pricing) includes 500 MB of database
space per project, 1 GB of separate file storage, 5 GB of uncached egress
and 50,000 monthly active users. This implementation uses the database.
A fleet download is about 20 KB after base64. One download per day for
2,000 players is about 1.2 GB per month before metadata, auth and other
traffic. Monitor database growth, egress and latency in the dashboard.
Free projects can pause after a week of inactivity. Keep offline downloads.
