-- Only the four public invoker functions are exposed through PostgREST.
-- The private schema must stay out of the Data API's exposed schemas.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table private.paperclips_saves (
  owner_id uuid not null references auth.users(id) on delete cascade,
  slot smallint not null check (slot between 0 and 8),
  revision uuid not null,
  received_at timestamptz not null,
  payload bytea not null check (octet_length(payload) between 18 and 131072
    and substring(payload from 1 for 3) = decode('1f8b08', 'hex')),
  primary key (owner_id, slot)
);
alter table private.paperclips_saves enable row level security;
revoke all on private.paperclips_saves from public, anon, authenticated;
grant select on private.paperclips_saves to authenticated;
create policy read_own_saves on private.paperclips_saves for select to authenticated
  using (owner_id = (select auth.uid()));

-- Slot zero is current, one is the last deliberate overwrite, two through
-- eight hold the final checkpoints from up to seven prior days of play.
create function public.clip_versions() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'revision', revision, 'slot', slot, 'receivedAt', received_at
  ) order by slot <> 0, received_at desc), '[]'::jsonb)
  from private.paperclips_saves where owner_id = (select auth.uid());
$$;

create function public.clip_read(wanted uuid) returns text
language sql stable security invoker set search_path = '' as $$
  select replace(encode(payload, 'base64'), chr(10), '')
  from private.paperclips_saves
  where owner_id = (select auth.uid()) and revision = wanted limit 1;
$$;

create function private.clip_write(expected uuid, encoded text, replacing boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  previous private.paperclips_saves%rowtype;
  next_id uuid := gen_random_uuid();
  stamp timestamptz := statement_timestamp();
  archive_slot smallint;
begin
  if player is null or encoded is null or octet_length(encoded) > 174764 then
    raise exception 'Invalid checkpoint';
  end if;
  -- Serialize even the first two writes to an empty account. A stale device
  -- cannot advance the revision or rotate a recovery copy.
  perform pg_advisory_xact_lock(hashtextextended(player::text, 0));
  select * into previous from private.paperclips_saves where owner_id = player and slot = 0;
  if previous.revision is distinct from expected then return null; end if;

  if previous.revision is not null then
    if (previous.received_at at time zone 'UTC')::date < (stamp at time zone 'UTC')::date then
      select n into archive_slot from generate_series(2, 8) n
        left join private.paperclips_saves s on s.owner_id = player and s.slot = n
        order by s.received_at nulls first, n limit 1;
    elsif replacing is true then
      archive_slot := 1;
    end if;
    if archive_slot is not null then
      insert into private.paperclips_saves values
        (player, archive_slot, previous.revision, previous.received_at, previous.payload)
      on conflict (owner_id, slot) do update set
        revision = excluded.revision, received_at = excluded.received_at, payload = excluded.payload;
    end if;
  end if;
  insert into private.paperclips_saves values (player, 0, next_id, stamp, decode(encoded, 'base64'))
    on conflict (owner_id, slot) do update set
      revision = excluded.revision, received_at = excluded.received_at, payload = excluded.payload;
  return next_id;
end;
$$;

create function public.clip_write(expected uuid, encoded text, replacing boolean)
returns uuid language sql security invoker set search_path = '' as $$
  select private.clip_write(expected, encoded, replacing);
$$;

-- Require a recent login, not just a recently refreshed access token.
create function private.clip_delete_account() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users u where u.id = auth.uid() and exists (
    select 1 from auth.sessions s where s.user_id = u.id
      and s.id = (auth.jwt() ->> 'session_id')::uuid
      and s.created_at > now() - interval '10 minutes'
  );
  return found;
end;
$$;
create function public.clip_delete_account() returns boolean
language sql security invoker set search_path = '' as $$
  select private.clip_delete_account();
$$;

revoke execute on function public.clip_versions(), public.clip_read(uuid),
  private.clip_write(uuid, text, boolean), public.clip_write(uuid, text, boolean),
  private.clip_delete_account(), public.clip_delete_account() from public, anon;
grant execute on function public.clip_versions(), public.clip_read(uuid),
  private.clip_write(uuid, text, boolean), public.clip_write(uuid, text, boolean),
  private.clip_delete_account(), public.clip_delete_account() to authenticated;
