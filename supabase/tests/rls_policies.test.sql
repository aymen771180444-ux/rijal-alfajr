-- RLS policy tests for C-03 (v0.1).
-- Runs entirely inside one transaction and ROLLS BACK: no test data is left behind.
-- Run as the postgres role (Supabase SQL editor, MCP execute_sql, or psql):
--   psql "$DEV_DB_URL" -f supabase/tests/rls_policies.test.sql
-- Output: one row per check (name, pass, detail). Every row must have pass = true.
-- Roles are simulated with SET LOCAL ROLE + request.jwt.claims, exactly as PostgREST does.

begin;

-- ---------------------------------------------------------------------------
-- Harness
-- ---------------------------------------------------------------------------
create temp table _t (n serial, name text not null, pass boolean not null, detail text) on commit drop;
grant all on _t to anon, authenticated, service_role;
grant usage on sequence _t_n_seq to anon, authenticated, service_role;

-- Act as an authenticated (e.g. anonymous sign-in) user.
create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
end $$;

create function pg_temp.login_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
end $$;

create function pg_temp.logout() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Run a statement that MUST fail; records pass when it raises.
create function pg_temp.expect_error(p_name text, p_sql text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
    insert into _t (name, pass, detail) values (p_name, false, 'statement succeeded');
  exception when others then
    insert into _t (name, pass, detail) values (p_name, true, sqlstate || ' ' || sqlerrm);
  end;
end $$;

-- Run a statement that MUST fail with a specific SQLSTATE (e.g. 42501 = RLS / privilege).
create function pg_temp.expect_sqlstate(p_name text, p_sql text, p_state text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
    insert into _t (name, pass, detail) values (p_name, false, 'statement succeeded');
  exception when others then
    insert into _t (name, pass, detail) values (p_name, sqlstate = p_state, sqlstate || ' ' || sqlerrm);
  end;
end $$;

-- Run a statement that MUST succeed.
create function pg_temp.expect_ok(p_name text, p_sql text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
    insert into _t (name, pass, detail) values (p_name, true, null);
  exception when others then
    insert into _t (name, pass, detail) values (p_name, false, sqlstate || ' ' || sqlerrm);
  end;
end $$;

-- Run a query returning one number and compare.
create function pg_temp.expect_count(p_name text, p_sql text, p_expected bigint) returns void language plpgsql as $$
declare v bigint;
begin
  begin
    execute p_sql into v;
    insert into _t (name, pass, detail) values (p_name, v = p_expected, 'got ' || v || ', expected ' || p_expected);
  exception when others then
    insert into _t (name, pass, detail) values (p_name, false, sqlstate || ' ' || sqlerrm);
  end;
end $$;

grant execute on all functions in schema pg_temp to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres). Fixed ids with a recognizable 'eeee' prefix.
-- ---------------------------------------------------------------------------
insert into auth.users (instance_id, id, aud, role, is_anonymous, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
select '00000000-0000-0000-0000-000000000000', u::uuid, 'authenticated', 'authenticated', true, now(), now(), '{}', '{}'
from unnest(array[
  'eeee0000-0000-4000-8000-000000000a01', -- guardian 1
  'eeee0000-0000-4000-8000-000000000a02', -- guardian 2
  'eeee0000-0000-4000-8000-000000000b01', -- imam of mosque A
  'eeee0000-0000-4000-8000-000000000b02', -- imam of mosque B
  'eeee0000-0000-4000-8000-000000000b03', -- outsider who registers a new mosque
  'eeee0000-0000-4000-8000-000000000c01', -- assistant candidates for mosque A (5)
  'eeee0000-0000-4000-8000-000000000c02',
  'eeee0000-0000-4000-8000-000000000c03',
  'eeee0000-0000-4000-8000-000000000c04',
  'eeee0000-0000-4000-8000-000000000c05'
]) as u;

insert into public.guardians (id, contact) values
  ('eeee0000-0000-4000-8000-000000000a01', 'guardian1@example.test'),
  ('eeee0000-0000-4000-8000-000000000a02', 'guardian2@example.test');

-- Mosque A and B approved (secret created by trigger), C pending (created by imam B).
insert into public.mosques (id, name, city, country, region, type, lat, lng, time_zone, fajr_time, status, created_by) values
  ('eeee0000-0000-4000-8000-00000000000a', 'Test Mosque A', 'Algiers', 'DZ', 'Alger', 'masjid', 36.75, 3.05, 'Africa/Algiers', '06:00', 'approved', 'eeee0000-0000-4000-8000-000000000b01'),
  ('eeee0000-0000-4000-8000-00000000000b', 'Test Mosque B', 'Paris', 'FR', 'Ile-de-France', 'jami', 48.85, 2.35, 'Europe/Paris', '06:30', 'approved', 'eeee0000-0000-4000-8000-000000000b02'),
  ('eeee0000-0000-4000-8000-00000000000c', 'Test Mosque C', 'Lyon', 'FR', 'Auvergne-Rhone-Alpes', 'musalla', 45.76, 4.83, 'Europe/Paris', '06:30', 'pending', 'eeee0000-0000-4000-8000-000000000b02');

insert into public.children (id, first_name, father_name, age, country, primary_mosque_id, guardian_id) values
  ('eeee0000-0000-4000-8000-0000000d0001', 'Ali',  'Omar',  9, 'DZ', 'eeee0000-0000-4000-8000-00000000000a', 'eeee0000-0000-4000-8000-000000000a01'),
  ('eeee0000-0000-4000-8000-0000000d0002', 'Musa', 'Yusuf', 7, 'FR', 'eeee0000-0000-4000-8000-00000000000b', 'eeee0000-0000-4000-8000-000000000a02'),
  ('eeee0000-0000-4000-8000-0000000d0003', 'Isa',  'Yusuf', 5, 'FR', null,                                   'eeee0000-0000-4000-8000-000000000a02');

-- Ali attended A (and once B); Musa attended B; Isa never attended.
insert into public.attendance (id, child_id, mosque_id, date, source, scanned_at, totp_step, totp_code, recorded_by, status) values
  ('eeee0000-0000-4000-8000-0000000e0001', 'eeee0000-0000-4000-8000-0000000d0001', 'eeee0000-0000-4000-8000-00000000000a', '2026-11-27', 'child_scan', now(), 1, 'AAAAAAAAAAAAA', null, 'confirmed'),
  ('eeee0000-0000-4000-8000-0000000e0002', 'eeee0000-0000-4000-8000-0000000d0001', 'eeee0000-0000-4000-8000-00000000000b', '2026-11-28', 'manual', now(), null, null, 'eeee0000-0000-4000-8000-000000000b02', 'confirmed'),
  ('eeee0000-0000-4000-8000-0000000e0003', 'eeee0000-0000-4000-8000-0000000d0002', 'eeee0000-0000-4000-8000-00000000000b', '2026-11-28', 'child_scan', now(), 1, 'BBBBBBBBBBBBB', null, 'confirmed');

-- ---------------------------------------------------------------------------
-- Fixture sanity (as postgres): triggers ran.
-- ---------------------------------------------------------------------------
select pg_temp.expect_count('trigger: creator of A is imam',
  $q$select count(*) from public.mosque_staff where mosque_id = 'eeee0000-0000-4000-8000-00000000000a' and user_id = 'eeee0000-0000-4000-8000-000000000b01' and role = 'imam'$q$, 1);
select pg_temp.expect_count('trigger: approved mosques A and B got a 32-byte secret',
  $q$select count(*) from public.mosque_secrets where mosque_id in ('eeee0000-0000-4000-8000-00000000000a','eeee0000-0000-4000-8000-00000000000b') and octet_length(secret) = 32$q$, 2);
select pg_temp.expect_count('trigger: pending mosque C has no secret',
  $q$select count(*) from public.mosque_secrets where mosque_id = 'eeee0000-0000-4000-8000-00000000000c'$q$, 0);
select pg_temp.expect_count('secrets are random (A <> B)',
  $q$select count(distinct secret) from public.mosque_secrets where mosque_id in ('eeee0000-0000-4000-8000-00000000000a','eeee0000-0000-4000-8000-00000000000b')$q$, 2);
select pg_temp.expect_error('constraint: invalid time zone rejected',
  $q$insert into public.mosques (name, city, country, region, type, lat, lng, time_zone, fajr_time) values ('X','X','DZ','X','masjid',0,0,'Mars/Olympus','06:00')$q$);
select pg_temp.expect_error('constraint: second attendance same child same day rejected by unique key',
  $q$insert into public.attendance (id, child_id, mosque_id, date, source, scanned_at, recorded_by) values (gen_random_uuid(), 'eeee0000-0000-4000-8000-0000000d0001', 'eeee0000-0000-4000-8000-00000000000a', '2026-11-27', 'manual', now(), 'eeee0000-0000-4000-8000-000000000b01')$q$);

-- ---------------------------------------------------------------------------
-- service_role (Edge Functions): exactly the privileges submit-scans / staff-mark need, nothing more.
-- ---------------------------------------------------------------------------
select pg_temp.expect_count('service_role: SELECT on lookup tables + SELECT/INSERT on attendance',
  $q$select count(*) from (values
      (has_table_privilege('service_role', 'public.children', 'SELECT')),
      (has_table_privilege('service_role', 'public.mosques', 'SELECT')),
      (has_table_privilege('service_role', 'public.mosque_secrets', 'SELECT')),
      (has_table_privilege('service_role', 'public.mosque_staff', 'SELECT')),
      (has_table_privilege('service_role', 'public.attendance', 'SELECT')),
      (has_table_privilege('service_role', 'public.attendance', 'INSERT'))) v(ok) where ok$q$, 6);
select pg_temp.expect_count('service_role: no UPDATE/DELETE on attendance, no writes to secrets, no guardians access',
  $q$select count(*) from (values
      (has_table_privilege('service_role', 'public.attendance', 'UPDATE')),
      (has_table_privilege('service_role', 'public.attendance', 'DELETE')),
      (has_table_privilege('service_role', 'public.mosque_secrets', 'INSERT,UPDATE,DELETE')),
      (has_table_privilege('service_role', 'public.guardians', 'SELECT,INSERT,UPDATE,DELETE'))) v(ok) where ok$q$, 0);
select set_config('role', 'service_role', true);
select pg_temp.expect_count('service_role reads secret + mosque + child + staff (RLS bypassed)',
  $q$select (select count(*) from public.mosque_secrets where mosque_id = 'eeee0000-0000-4000-8000-00000000000a')
          + (select count(*) from public.mosques where id = 'eeee0000-0000-4000-8000-00000000000c')
          + (select count(*) from public.children where id = 'eeee0000-0000-4000-8000-0000000d0003')
          + (select count(*) from public.mosque_staff where mosque_id = 'eeee0000-0000-4000-8000-00000000000a')$q$, 4);
select pg_temp.expect_ok('service_role inserts attendance',
  $q$insert into public.attendance (id, child_id, mosque_id, date, source, scanned_at, recorded_by) values ('eeee0000-0000-4000-8000-0000000e0009', 'eeee0000-0000-4000-8000-0000000d0003', 'eeee0000-0000-4000-8000-00000000000b', '2026-11-26', 'manual', now(), 'eeee0000-0000-4000-8000-000000000b02')$q$);
select pg_temp.expect_error('service_role cannot update attendance (no editing past days)',
  $q$update public.attendance set status = 'rejected' where id = 'eeee0000-0000-4000-8000-0000000e0009'$q$);
select pg_temp.logout();

-- ---------------------------------------------------------------------------
-- anon (no sign-in): nothing at all.
-- ---------------------------------------------------------------------------
select pg_temp.login_anon();
select pg_temp.expect_error('anon cannot read mosques',        $q$select count(*) from public.mosques$q$);
select pg_temp.expect_error('anon cannot read children',       $q$select count(*) from public.children$q$);
select pg_temp.expect_error('anon cannot read mosque_secrets', $q$select count(*) from public.mosque_secrets$q$);
select pg_temp.expect_error('anon cannot read attendance',     $q$select count(*) from public.attendance$q$);
select pg_temp.expect_error('anon cannot read guardians',      $q$select count(*) from public.guardians$q$);
select pg_temp.logout();

-- ---------------------------------------------------------------------------
-- Guardian 1
-- ---------------------------------------------------------------------------
select pg_temp.login('eeee0000-0000-4000-8000-000000000a01');
select pg_temp.expect_count('guardian1 sees own child',
  $q$select count(*) from public.children where id = 'eeee0000-0000-4000-8000-0000000d0001'$q$, 1);
select pg_temp.expect_count('guardian1 cannot read another guardian''s children',
  $q$select count(*) from public.children where guardian_id = 'eeee0000-0000-4000-8000-000000000a02'$q$, 0);
select pg_temp.expect_count('guardian1 sees exactly 1 child in total',
  $q$select count(*) from public.children$q$, 1);
select pg_temp.expect_count('guardian1 cannot read ANY mosque secret',
  $q$select count(*) from public.mosque_secrets$q$, 0);
select pg_temp.expect_count('guardian1 reads only own guardian row',
  $q$select count(*) from public.guardians$q$, 1);
select pg_temp.expect_count('guardian1 sees own child''s attendance (2 rows, both mosques)',
  $q$select count(*) from public.attendance$q$, 2);
select pg_temp.expect_count('guardian1 sees approved mosques A and B but not pending C',
  $q$select count(*) from public.mosques where id::text like 'eeee%'$q$, 2);
select pg_temp.expect_count('guardian1 cannot read mosque_staff of A/B',
  $q$select count(*) from public.mosque_staff$q$, 0);
select pg_temp.expect_ok('guardian1 can add own child',
  $q$insert into public.children (id, first_name, father_name, age, country) values ('eeee0000-0000-4000-8000-0000000d0009','Zaid','Omar',6,'DZ')$q$);
select pg_temp.expect_error('guardian1 cannot add a child under guardian2',
  $q$insert into public.children (id, first_name, father_name, age, country, guardian_id) values (gen_random_uuid(),'X','Y',6,'DZ','eeee0000-0000-4000-8000-000000000a02')$q$);
select pg_temp.expect_count('guardian1 cannot update guardian2''s child (0 rows)',
  $q$with u as (update public.children set first_name = 'Hacked' where id = 'eeee0000-0000-4000-8000-0000000d0002' returning 1) select count(*) from u$q$, 0);
select pg_temp.expect_count('guardian1 cannot delete guardian2''s child (0 rows)',
  $q$with d as (delete from public.children where id = 'eeee0000-0000-4000-8000-0000000d0002' returning 1) select count(*) from d$q$, 0);
select pg_temp.expect_error('guardian1 cannot move own child to another guardian',
  $q$update public.children set guardian_id = 'eeee0000-0000-4000-8000-000000000a02' where id = 'eeee0000-0000-4000-8000-0000000d0001'$q$);
select pg_temp.expect_error('guardian1 cannot insert attendance directly',
  $q$insert into public.attendance (id, child_id, mosque_id, date, source, scanned_at, recorded_by) values (gen_random_uuid(), 'eeee0000-0000-4000-8000-0000000d0001', 'eeee0000-0000-4000-8000-00000000000a', '2026-11-29', 'manual', now(), 'eeee0000-0000-4000-8000-000000000a01')$q$);
select pg_temp.expect_error('guardian1 cannot update attendance',
  $q$update public.attendance set status = 'confirmed'$q$);
select pg_temp.expect_error('guardian1 cannot insert a mosque secret',
  $q$insert into public.mosque_secrets (mosque_id) values ('eeee0000-0000-4000-8000-00000000000c')$q$);
select pg_temp.expect_error('guardian1 cannot make himself staff of mosque A',
  $q$insert into public.mosque_staff (mosque_id, user_id, role) values ('eeee0000-0000-4000-8000-00000000000a','eeee0000-0000-4000-8000-000000000a01','assistant')$q$);
select pg_temp.expect_count('guardian1 cannot update mosque A (0 rows)',
  $q$with u as (update public.mosques set fajr_time = '04:00' where id = 'eeee0000-0000-4000-8000-00000000000a' returning 1) select count(*) from u$q$, 0);
select pg_temp.expect_error('guardian1 cannot set a mosque status',
  $q$update public.mosques set status = 'approved' where id = 'eeee0000-0000-4000-8000-00000000000c'$q$);
select pg_temp.logout();

-- ---------------------------------------------------------------------------
-- Imam of mosque A
-- ---------------------------------------------------------------------------
select pg_temp.login('eeee0000-0000-4000-8000-000000000b01');
select pg_temp.expect_count('imamA reads secret of mosque A',
  $q$select count(*) from public.mosque_secrets where mosque_id = 'eeee0000-0000-4000-8000-00000000000a'$q$, 1);
select pg_temp.expect_count('imamA cannot read secret of mosque B',
  $q$select count(*) from public.mosque_secrets where mosque_id = 'eeee0000-0000-4000-8000-00000000000b'$q$, 0);
select pg_temp.expect_count('imamA sees child who attended A (Ali)',
  $q$select count(*) from public.children where id = 'eeee0000-0000-4000-8000-0000000d0001'$q$, 1);
select pg_temp.expect_count('imamA cannot see children who only attended B or never attended',
  $q$select count(*) from public.children where id in ('eeee0000-0000-4000-8000-0000000d0002','eeee0000-0000-4000-8000-0000000d0003')$q$, 0);
select pg_temp.expect_count('imamA cannot read B''s attendance of other children',
  $q$select count(*) from public.attendance where child_id = 'eeee0000-0000-4000-8000-0000000d0002'$q$, 0);
select pg_temp.expect_count('imamA sees all days of his child Ali (global streak)',
  $q$select count(*) from public.attendance where child_id = 'eeee0000-0000-4000-8000-0000000d0001'$q$, 2);
select pg_temp.expect_count('imamA cannot read any guardian row (contact hidden from staff)',
  $q$select count(*) from public.guardians$q$, 0);
select pg_temp.expect_count('imamA sees staff of A only',
  $q$select count(*) from public.mosque_staff where mosque_id <> 'eeee0000-0000-4000-8000-00000000000a'$q$, 0);
select pg_temp.expect_count('imamA cannot read pending mosque C of another imam',
  $q$select count(*) from public.mosques where id = 'eeee0000-0000-4000-8000-00000000000c'$q$, 0);
select pg_temp.expect_count('imamA can update Fajr time of A',
  $q$with u as (update public.mosques set fajr_time = '06:05' where id = 'eeee0000-0000-4000-8000-00000000000a' returning 1) select count(*) from u$q$, 1);
select pg_temp.expect_count('imamA cannot update mosque B (0 rows)',
  $q$with u as (update public.mosques set fajr_time = '04:00' where id = 'eeee0000-0000-4000-8000-00000000000b' returning 1) select count(*) from u$q$, 0);
select pg_temp.expect_error('imamA cannot approve/alter status of his own mosque',
  $q$update public.mosques set status = 'rejected' where id = 'eeee0000-0000-4000-8000-00000000000a'$q$);
select pg_temp.expect_error('imamA cannot read or change secret (update)',
  $q$update public.mosque_secrets set secret = extensions.gen_random_bytes(32)$q$);
select pg_temp.expect_error('imamA cannot insert attendance directly',
  $q$insert into public.attendance (id, child_id, mosque_id, date, source, scanned_at, recorded_by) values (gen_random_uuid(), 'eeee0000-0000-4000-8000-0000000d0003', 'eeee0000-0000-4000-8000-00000000000a', '2026-11-29', 'manual', now(), 'eeee0000-0000-4000-8000-000000000b01')$q$);
select pg_temp.expect_error('imamA cannot add an assistant to mosque B',
  $q$insert into public.mosque_staff (mosque_id, user_id, role) values ('eeee0000-0000-4000-8000-00000000000b','eeee0000-0000-4000-8000-000000000c01','assistant')$q$);
select pg_temp.expect_error('imamA cannot add a second imam',
  $q$insert into public.mosque_staff (mosque_id, user_id, role) values ('eeee0000-0000-4000-8000-00000000000a','eeee0000-0000-4000-8000-000000000c01','imam')$q$);
select pg_temp.expect_ok('imamA adds assistant 1',
  $q$insert into public.mosque_staff (mosque_id, user_id, role) values ('eeee0000-0000-4000-8000-00000000000a','eeee0000-0000-4000-8000-000000000c01','assistant')$q$);
select pg_temp.expect_ok('imamA adds assistant 2',
  $q$insert into public.mosque_staff (mosque_id, user_id, role) values ('eeee0000-0000-4000-8000-00000000000a','eeee0000-0000-4000-8000-000000000c02','assistant')$q$);
select pg_temp.expect_ok('imamA adds assistant 3',
  $q$insert into public.mosque_staff (mosque_id, user_id, role) values ('eeee0000-0000-4000-8000-00000000000a','eeee0000-0000-4000-8000-000000000c03','assistant')$q$);
select pg_temp.expect_ok('imamA adds assistant 4',
  $q$insert into public.mosque_staff (mosque_id, user_id, role) values ('eeee0000-0000-4000-8000-00000000000a','eeee0000-0000-4000-8000-000000000c04','assistant')$q$);
select pg_temp.expect_sqlstate('imamA cannot add a 5th assistant (max 4)',
  $q$insert into public.mosque_staff (mosque_id, user_id, role) values ('eeee0000-0000-4000-8000-00000000000a','eeee0000-0000-4000-8000-000000000c05','assistant')$q$, '23514');
select pg_temp.expect_count('imamA removes assistant 4',
  $q$with d as (delete from public.mosque_staff where user_id = 'eeee0000-0000-4000-8000-000000000c04' returning 1) select count(*) from d$q$, 1);
select pg_temp.expect_count('imamA cannot remove himself as imam (0 rows)',
  $q$with d as (delete from public.mosque_staff where user_id = 'eeee0000-0000-4000-8000-000000000b01' returning 1) select count(*) from d$q$, 0);
select pg_temp.logout();

-- ---------------------------------------------------------------------------
-- Assistant of mosque A
-- ---------------------------------------------------------------------------
select pg_temp.login('eeee0000-0000-4000-8000-000000000c01');
select pg_temp.expect_count('assistantA reads secret of A',
  $q$select count(*) from public.mosque_secrets where mosque_id = 'eeee0000-0000-4000-8000-00000000000a'$q$, 1);
select pg_temp.expect_count('assistantA cannot read secret of B',
  $q$select count(*) from public.mosque_secrets where mosque_id = 'eeee0000-0000-4000-8000-00000000000b'$q$, 0);
select pg_temp.expect_sqlstate('assistantA cannot add assistants (imam only; RLS, not the cap)',
  $q$insert into public.mosque_staff (mosque_id, user_id, role) values ('eeee0000-0000-4000-8000-00000000000a','eeee0000-0000-4000-8000-000000000c05','assistant')$q$, '42501');
select pg_temp.expect_count('assistantA cannot remove the imam (0 rows)',
  $q$with d as (delete from public.mosque_staff where role = 'imam' returning 1) select count(*) from d$q$, 0);
select pg_temp.expect_count('assistantA cannot update mosque A (imam only, 0 rows)',
  $q$with u as (update public.mosques set fajr_time = '04:00' where id = 'eeee0000-0000-4000-8000-00000000000a' returning 1) select count(*) from u$q$, 0);
select pg_temp.expect_count('assistantA can leave the mosque',
  $q$with d as (delete from public.mosque_staff where user_id = 'eeee0000-0000-4000-8000-000000000c01' returning 1) select count(*) from d$q$, 1);
select pg_temp.expect_count('former assistantA no longer reads secret of A',
  $q$select count(*) from public.mosque_secrets$q$, 0);
select pg_temp.logout();

-- ---------------------------------------------------------------------------
-- Imam of mosque B (staff of B cannot read A's data)
-- ---------------------------------------------------------------------------
select pg_temp.login('eeee0000-0000-4000-8000-000000000b02');
select pg_temp.expect_count('imamB cannot read secret of A',
  $q$select count(*) from public.mosque_secrets where mosque_id = 'eeee0000-0000-4000-8000-00000000000a'$q$, 0);
select pg_temp.expect_count('imamB cannot read staff of A',
  $q$select count(*) from public.mosque_staff where mosque_id = 'eeee0000-0000-4000-8000-00000000000a'$q$, 0);
select pg_temp.expect_count('imamB sees his own pending mosque C',
  $q$select count(*) from public.mosques where id = 'eeee0000-0000-4000-8000-00000000000c'$q$, 1);
select pg_temp.expect_count('imamB sees children who attended B (Ali, Musa, Isa) only, not Zaid',
  $q$select count(*) from public.children$q$, 3);
select pg_temp.logout();

-- ---------------------------------------------------------------------------
-- Mosque registration by a new user
-- ---------------------------------------------------------------------------
select pg_temp.login('eeee0000-0000-4000-8000-000000000b03');
select pg_temp.expect_error('new user cannot register a mosque as already approved',
  $q$insert into public.mosques (name, city, country, region, type, lat, lng, time_zone, fajr_time, status) values ('D','Oran','DZ','Oran','masjid',35.7,-0.6,'Africa/Algiers','06:10','approved')$q$);
select pg_temp.expect_ok('new user registers mosque D (approved at once, C-16)',
  $q$insert into public.mosques (id, name, city, country, region, type, lat, lng, time_zone, fajr_time) values ('eeee0000-0000-4000-8000-00000000000d','D','Oran','DZ','Oran','masjid',35.7,-0.6,'Africa/Algiers','06:10')$q$);
select pg_temp.expect_count('registrant sees D as approved and is its imam',
  $q$select count(*) from public.mosques m join public.mosque_staff s on s.mosque_id = m.id where m.id = 'eeee0000-0000-4000-8000-00000000000d' and m.status = 'approved' and s.role = 'imam' and s.user_id = 'eeee0000-0000-4000-8000-000000000b03'$q$, 1);
select pg_temp.expect_count('the imam of D reads exactly one 32-byte secret right away',
  $q$select count(*) from public.mosque_secrets where mosque_id = 'eeee0000-0000-4000-8000-00000000000d' and octet_length(secret) = 32$q$, 1);
select pg_temp.expect_error('registrant cannot set owner_alerted_at',
  $q$update public.mosques set owner_alerted_at = now() where id = 'eeee0000-0000-4000-8000-00000000000d'$q$);
select pg_temp.logout();

-- ---------------------------------------------------------------------------
-- C-16: auto-approve, rate limit, owner RPCs, suspension
-- ---------------------------------------------------------------------------
select pg_temp.expect_count('new mosque D waits for an owner alert (owner_alerted_at is null)',
  $q$select count(*) from public.mosques where id = 'eeee0000-0000-4000-8000-00000000000d' and owner_alerted_at is null$q$, 1);
select pg_temp.expect_count('insert queued exactly one poke to notify-owner (pg_net; needs private.settings url)',
  $q$select count(*) from net.http_request_queue where url like '%/notify-owner' and convert_from(body, 'UTF8')::jsonb ->> 'kind' = 'mosque' and exists (select 1 from private.settings where key = 'notify_owner_url')$q$,
  (select count(*) from private.settings where key = 'notify_owner_url'));

select pg_temp.login('eeee0000-0000-4000-8000-000000000a01');
select pg_temp.expect_count('a guardian sees approved mosque D in the public list',
  $q$select count(*) from public.mosques where id = 'eeee0000-0000-4000-8000-00000000000d'$q$, 1);
select pg_temp.expect_count('a guardian still cannot read the secret of D',
  $q$select count(*) from public.mosque_secrets where mosque_id = 'eeee0000-0000-4000-8000-00000000000d'$q$, 0);
select pg_temp.expect_sqlstate('a guardian cannot call owner_claim_new_mosques',
  $q$select * from public.owner_claim_new_mosques()$q$, '42501');
select pg_temp.expect_sqlstate('a guardian cannot call owner_daily_stats',
  $q$select public.owner_daily_stats()$q$, '42501');
select pg_temp.expect_sqlstate('a guardian cannot call owner_set_mosque_status',
  $q$select public.owner_set_mosque_status('eeee0000-0000-4000-8000-00000000000d', 'x', 'suspended')$q$, '42501');
select pg_temp.logout();

select pg_temp.login_anon();
select pg_temp.expect_sqlstate('anon cannot call owner_mosque_by_token',
  $q$select * from public.owner_mosque_by_token('eeee0000-0000-4000-8000-00000000000d', 'x')$q$, '42501');
select pg_temp.logout();

-- Rate limit: b03 already registered D; two more are fine, the 4th in 24 hours is refused.
select pg_temp.login('eeee0000-0000-4000-8000-000000000b03');
select pg_temp.expect_ok('rate limit: 2nd mosque in 24h is allowed',
  $q$insert into public.mosques (name, city, country, region, type, lat, lng, time_zone, fajr_time) values ('E','Oran','DZ','Oran','masjid',35.7,-0.6,'Africa/Algiers','06:10')$q$);
select pg_temp.expect_ok('rate limit: 3rd mosque in 24h is allowed',
  $q$insert into public.mosques (name, city, country, region, type, lat, lng, time_zone, fajr_time) values ('F','Oran','DZ','Oran','masjid',35.7,-0.6,'Africa/Algiers','06:10')$q$);
select pg_temp.expect_sqlstate('rate limit: 4th mosque in 24h is refused',
  $q$insert into public.mosques (name, city, country, region, type, lat, lng, time_zone, fajr_time) values ('G','Oran','DZ','Oran','masjid',35.7,-0.6,'Africa/Algiers','06:10')$q$, '23514');
select pg_temp.logout();

-- Owner RPCs as service_role (what notify-owner does).
set local role service_role;
create temp table _claim on commit drop as
  select * from public.owner_claim_new_mosques() where id = 'eeee0000-0000-4000-8000-00000000000d';
reset role;
select pg_temp.expect_count('claim returns D once with a 48-hex admin token',
  $q$select count(*) from _claim where admin_token ~ '^[0-9a-f]{48}$'$q$, 1);
select pg_temp.expect_count('a second claim returns nothing new for D',
  $q$select count(*) from public.owner_claim_new_mosques() where id = 'eeee0000-0000-4000-8000-00000000000d'$q$, 0);
select pg_temp.expect_count('wrong token cannot suspend D',
  $q$select count(*) from (select public.owner_set_mosque_status('eeee0000-0000-4000-8000-00000000000d', repeat('0', 48), 'suspended') as n) x where n is not null$q$, 0);
select pg_temp.expect_count('right token suspends D',
  $q$select count(*) from (select public.owner_set_mosque_status('eeee0000-0000-4000-8000-00000000000d', (select admin_token from _claim), 'suspended') as n) x where n = 'D'$q$, 1);
select pg_temp.expect_count('digest is claimed once per day',
  $q$select (public.owner_claim_daily_digest('2000-01-01')::int + public.owner_claim_daily_digest('2000-01-01')::int)$q$, 1);
select pg_temp.expect_count('daily stats has 6 counters (counts only, no child names)',
  $q$select count(*) from jsonb_object_keys(public.owner_daily_stats())$q$, 6);

select pg_temp.login('eeee0000-0000-4000-8000-000000000a01');
select pg_temp.expect_count('suspended D is hidden from guardians',
  $q$select count(*) from public.mosques where id = 'eeee0000-0000-4000-8000-00000000000d'$q$, 0);
select pg_temp.logout();
select pg_temp.login('eeee0000-0000-4000-8000-000000000b03');
select pg_temp.expect_count('the imam of D still sees it as suspended',
  $q$select count(*) from public.mosques where id = 'eeee0000-0000-4000-8000-00000000000d' and status = 'suspended'$q$, 1);
select pg_temp.logout();

-- ---------------------------------------------------------------------------
-- Results
-- ---------------------------------------------------------------------------
select n, pass, name, detail,
       (select count(*) from _t where not pass) as failures,
       (select count(*) from _t) as total
from _t
order by pass, n;

rollback;
