-- C-03 / v0.1: integrity triggers.
--  * mosques.time_zone must be a valid IANA name.
--  * Registering a mosque makes its creator the imam.
--  * Approving a mosque creates its 32-byte TOTP secret server-side (once; never rotated by this trigger).
--  * At most 4 assistants per mosque (D15), race-safe via a row lock on the mosque.
-- Trigger functions live in schema "private" and are not executable by API roles.
-- Down (manual): drop the triggers below and the private.* trigger functions.

create or replace function private.mosques_validate_time_zone()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'invalid time zone: %', new.time_zone using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger mosques_validate_time_zone
  before insert or update of time_zone on public.mosques
  for each row execute function private.mosques_validate_time_zone();

create or replace function private.mosques_add_creator_as_imam()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.created_by is not null then
    insert into public.mosque_staff (mosque_id, user_id, role)
    values (new.id, new.created_by, 'imam')
    on conflict do nothing;
  end if;
  return null;
end;
$$;

create trigger mosques_add_creator_as_imam
  after insert on public.mosques
  for each row execute function private.mosques_add_creator_as_imam();

create or replace function private.mosques_ensure_secret()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'approved' then
    insert into public.mosque_secrets (mosque_id) values (new.id) on conflict (mosque_id) do nothing;
  end if;
  return null;
end;
$$;

create trigger mosques_ensure_secret
  after insert or update of status on public.mosques
  for each row execute function private.mosques_ensure_secret();

create or replace function private.mosque_staff_limit_assistants()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  if new.role <> 'assistant' then
    return new;
  end if;
  -- Serialize concurrent inserts for the same mosque.
  perform 1 from public.mosques m where m.id = new.mosque_id for update;
  select count(*) into v_count
  from public.mosque_staff s
  where s.mosque_id = new.mosque_id and s.role = 'assistant' and s.user_id <> new.user_id;
  if v_count >= 4 then
    raise exception 'max_assistants: a mosque can have at most 4 assistants' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger mosque_staff_limit_assistants
  before insert or update of role, mosque_id on public.mosque_staff
  for each row execute function private.mosque_staff_limit_assistants();

revoke all on function private.mosques_validate_time_zone() from public, anon, authenticated;
revoke all on function private.mosques_add_creator_as_imam() from public, anon, authenticated;
revoke all on function private.mosques_ensure_secret() from public, anon, authenticated;
revoke all on function private.mosque_staff_limit_assistants() from public, anon, authenticated;
