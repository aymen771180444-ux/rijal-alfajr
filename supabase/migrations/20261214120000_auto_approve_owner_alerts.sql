-- C-16 (D40): auto-approve new mosques, `suspended` status, registration rate limit, owner alerts.
--  * A mosque registered by a client is 'approved' at once; its TOTP secret is created by the existing
--    mosques_ensure_secret trigger (server-side, never sent to a child's phone).
--  * 'suspended' replaces manual approval as the owner's control: hidden from the public list, scans rejected
--    (submit-scans / staff-mark already require status = 'approved').
--  * Rate limit per account: at most 3 mosques in 24 hours and 5 in total (owner/SQL inserts are not limited).
--  * Owner alerts go through the `notify-owner` Edge Function (e-mail). The database only "pokes" it:
--    the function claims un-alerted mosques itself, so a poke carries no data and no secret.
--    Poke URL lives in private.settings ('notify_owner_url'), set per project outside migrations.
--  * pg_cron: daily digest at 05:00 UTC, plus an hourly retry for any mosque alert that failed.
-- Down (manual):
--   select cron.unschedule('owner-daily-digest'); select cron.unschedule('owner-mosque-alert-retry');
--   drop trigger mosques_poke_owner on public.mosques; drop trigger mosques_rate_limit on public.mosques;
--   drop function public.owner_claim_new_mosques(), public.owner_unclaim_mosques(uuid[]),
--     public.owner_claim_daily_digest(date), public.owner_unclaim_daily_digest(date), public.owner_daily_stats(),
--     public.owner_mosque_by_token(uuid, text), public.owner_set_mosque_status(uuid, text, text),
--     private.poke_notify_owner(text), private.mosques_poke_owner(), private.mosques_rate_limit();
--   drop table private.owner_digests, private.mosque_admin_tokens, private.settings;
--   alter table public.mosques drop column owner_alerted_at; restore the status check/default and mosques_insert_own.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- Status: auto-approve + suspended
-- ---------------------------------------------------------------------------
alter table public.mosques drop constraint if exists mosques_status_check;
alter table public.mosques
  add constraint mosques_status_check check (status in ('pending', 'approved', 'rejected', 'suspended'));
alter table public.mosques alter column status set default 'approved';

-- Clients still cannot write `status` (no column privilege); the default makes their row approved.
drop policy if exists mosques_insert_own on public.mosques;
create policy mosques_insert_own on public.mosques
  for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'approved');

-- Owner alert bookkeeping (not secret; clients cannot write it).
alter table public.mosques add column if not exists owner_alerted_at timestamptz;
-- Mosques that existed before C-16 were already known to the owner.
update public.mosques set owner_alerted_at = now() where owner_alerted_at is null;
update public.mosques set status = 'approved' where status = 'pending';

-- ---------------------------------------------------------------------------
-- Rate limit
-- ---------------------------------------------------------------------------
create or replace function private.mosques_rate_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_day int;
  v_all int;
begin
  if v_uid is null then
    return new; -- server-side / owner insert
  end if;
  perform pg_advisory_xact_lock(hashtext('mosque_rate:' || v_uid::text));
  select count(*) filter (where m.created_at > now() - interval '24 hours'), count(*)
    into v_day, v_all
  from public.mosques m where m.created_by = v_uid;
  if v_day >= 3 or v_all >= 5 then
    raise exception 'rate_limited: too many mosques registered from this account' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger mosques_rate_limit
  before insert on public.mosques
  for each row execute function private.mosques_rate_limit();

-- ---------------------------------------------------------------------------
-- Private state for alerts
-- ---------------------------------------------------------------------------
create table if not exists private.settings (
  key   text primary key,
  value text not null
);

create table if not exists private.mosque_admin_tokens (
  mosque_id  uuid primary key references public.mosques (id) on delete cascade,
  token      text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  created_at timestamptz not null default now()
);

create table if not exists private.owner_digests (
  day     date primary key,
  sent_at timestamptz not null default now()
);

revoke all on private.settings, private.mosque_admin_tokens, private.owner_digests from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Poke the notify-owner function (async via pg_net; never blocks or fails a registration)
-- ---------------------------------------------------------------------------
create or replace function private.poke_notify_owner(p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_url text;
begin
  select s.value into v_url from private.settings s where s.key = 'notify_owner_url';
  if v_url is null then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('kind', p_kind),
    headers := jsonb_build_object('Content-Type', 'application/json'),
    timeout_milliseconds := 10000
  );
exception when others then
  raise warning 'poke_notify_owner failed: %', sqlerrm;
end $$;

create or replace function private.mosques_poke_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.poke_notify_owner('mosque');
  return null;
end $$;

create trigger mosques_poke_owner
  after insert on public.mosques
  for each statement execute function private.mosques_poke_owner();

-- ---------------------------------------------------------------------------
-- RPCs for the notify-owner function (service_role only)
-- ---------------------------------------------------------------------------
-- Atomically claims every mosque not yet alerted; returns it with its admin (suspend-link) token.
create or replace function public.owner_claim_new_mosques()
returns table (id uuid, name text, city text, region text, country text, type text, created_at timestamptz, admin_token text)
language plpgsql security definer set search_path = '' as $$
begin
  return query
  with claimed as (
    update public.mosques m set owner_alerted_at = now()
    where m.owner_alerted_at is null
    returning m.id, m.name, m.city, m.region, m.country, m.type, m.created_at
  ), tokens as (
    insert into private.mosque_admin_tokens (mosque_id)
    select c.id from claimed c
    on conflict (mosque_id) do update set mosque_id = excluded.mosque_id
    returning mosque_admin_tokens.mosque_id, mosque_admin_tokens.token
  )
  select c.id, c.name, c.city, c.region, c.country, c.type, c.created_at, t.token
  from claimed c join tokens t on t.mosque_id = c.id
  order by c.created_at;
end $$;

-- Releases a claim when the e-mail could not be sent, so the hourly retry sends it.
create or replace function public.owner_unclaim_mosques(p_ids uuid[])
returns void language sql security definer set search_path = '' as $$
  update public.mosques set owner_alerted_at = null where id = any (p_ids);
$$;

create or replace function public.owner_claim_daily_digest(p_day date)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into private.owner_digests (day) values (p_day) on conflict (day) do nothing;
  return found;
end $$;

create or replace function public.owner_unclaim_daily_digest(p_day date)
returns void language sql security definer set search_path = '' as $$
  delete from private.owner_digests where day = p_day;
$$;

-- Counts only (minimal child data: no names leave the database).
create or replace function public.owner_daily_stats()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'new_children',      (select count(*) from public.children c where c.created_at > now() - interval '24 hours'),
    'total_children',    (select count(*) from public.children),
    'new_mosques',       (select count(*) from public.mosques m where m.created_at > now() - interval '24 hours'),
    'active_mosques',    (select count(*) from public.mosques m where m.status = 'approved'),
    'suspended_mosques', (select count(*) from public.mosques m where m.status = 'suspended'),
    'attendance_24h',    (select count(*) from public.attendance a
                            where a.status = 'confirmed' and a.created_at > now() - interval '24 hours')
  );
$$;

create or replace function public.owner_mosque_by_token(p_mosque uuid, p_token text)
returns table (name text, city text, status text)
language sql stable security definer set search_path = '' as $$
  select m.name, m.city, m.status
  from public.mosques m join private.mosque_admin_tokens t on t.mosque_id = m.id
  where m.id = p_mosque and t.token = p_token;
$$;

-- The owner's suspend / re-activate switch (from the link in the alert e-mail).
create or replace function public.owner_set_mosque_status(p_mosque uuid, p_token text, p_status text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if p_status not in ('approved', 'suspended') then
    raise exception 'bad_status' using errcode = 'check_violation';
  end if;
  update public.mosques m set status = p_status
  from private.mosque_admin_tokens t
  where m.id = p_mosque and t.mosque_id = m.id and t.token = p_token
  returning m.name into v_name;
  return v_name; -- null when the token does not match
end $$;

revoke all on function
  public.owner_claim_new_mosques(), public.owner_unclaim_mosques(uuid[]),
  public.owner_claim_daily_digest(date), public.owner_unclaim_daily_digest(date), public.owner_daily_stats(),
  public.owner_mosque_by_token(uuid, text), public.owner_set_mosque_status(uuid, text, text)
  from public, anon, authenticated;
grant execute on function
  public.owner_claim_new_mosques(), public.owner_unclaim_mosques(uuid[]),
  public.owner_claim_daily_digest(date), public.owner_unclaim_daily_digest(date), public.owner_daily_stats(),
  public.owner_mosque_by_token(uuid, text), public.owner_set_mosque_status(uuid, text, text)
  to service_role;

revoke all on function private.mosques_rate_limit(), private.poke_notify_owner(text), private.mosques_poke_owner()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Schedules
-- ---------------------------------------------------------------------------
select cron.schedule('owner-daily-digest', '0 5 * * *', $$select private.poke_notify_owner('daily')$$);
select cron.schedule('owner-mosque-alert-retry', '17 * * * *', $$select private.poke_notify_owner('mosque')$$);
