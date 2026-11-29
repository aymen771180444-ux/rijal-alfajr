-- C-03 / v0.1: Row Level Security, deny by default.
-- Every table has RLS on. anon gets nothing. authenticated (incl. anonymous sign-in users, D8) gets only
-- the table/column privileges listed here, further filtered by the policies below.
-- Writes to attendance and mosque_secrets happen only server-side (service role / triggers).
-- Down (manual): drop the policies below, drop the private.* functions, revoke the grants.

-- ---------------------------------------------------------------------------
-- Helper predicates. SECURITY DEFINER so they can read mosque_staff / attendance / children
-- without recursive RLS. They live in schema "private", which the API does not expose.
-- ---------------------------------------------------------------------------
create or replace function private.is_mosque_staff(p_mosque_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.mosque_staff s
    where s.mosque_id = p_mosque_id and s.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_mosque_imam(p_mosque_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.mosque_staff s
    where s.mosque_id = p_mosque_id and s.user_id = (select auth.uid()) and s.role = 'imam'
  );
$$;

create or replace function private.is_guardian_of(p_child_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.children c
    where c.id = p_child_id and c.guardian_id = (select auth.uid())
  );
$$;

-- True when the child has at least one attendance at a mosque where the caller is staff.
create or replace function private.staff_can_see_child(p_child_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.attendance a
    join public.mosque_staff s on s.mosque_id = a.mosque_id
    where a.child_id = p_child_id and s.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_mosque_staff(uuid) from public, anon;
revoke all on function private.is_mosque_imam(uuid) from public, anon;
revoke all on function private.is_guardian_of(uuid) from public, anon;
revoke all on function private.staff_can_see_child(uuid) from public, anon;
grant execute on function private.is_mosque_staff(uuid) to authenticated;
grant execute on function private.is_mosque_imam(uuid) to authenticated;
grant execute on function private.is_guardian_of(uuid) to authenticated;
grant execute on function private.staff_can_see_child(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS and reset privileges (Supabase grants ALL to anon/authenticated by default).
-- ---------------------------------------------------------------------------
alter table public.guardians      enable row level security;
alter table public.mosques        enable row level security;
alter table public.mosque_staff   enable row level security;
alter table public.mosque_secrets enable row level security;
alter table public.children       enable row level security;
alter table public.attendance     enable row level security;

revoke all on table
  public.guardians, public.mosques, public.mosque_staff, public.mosque_secrets, public.children, public.attendance
from anon, authenticated;

-- ---------------------------------------------------------------------------
-- guardians: a user sees and edits only their own row. No staff policy exists, so staff never see contact.
-- ---------------------------------------------------------------------------
grant select, delete on public.guardians to authenticated;
grant insert (id, contact) on public.guardians to authenticated;
grant update (contact) on public.guardians to authenticated;

create policy guardians_select_own on public.guardians
  for select to authenticated using (id = (select auth.uid()));
create policy guardians_insert_own on public.guardians
  for insert to authenticated with check (id = (select auth.uid()));
create policy guardians_update_own on public.guardians
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy guardians_delete_own on public.guardians
  for delete to authenticated using (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- mosques: approved mosques are public to signed-in users (the family app needs name, time zone and
-- Fajr time offline). Pending/rejected mosques are visible only to their creator and staff.
-- status and created_by are not writable by clients (no column privilege); approval is server-side.
-- ---------------------------------------------------------------------------
grant select on public.mosques to authenticated;
grant insert (id, name, city, country, region, type, lat, lng, time_zone, fajr_time) on public.mosques to authenticated;
grant update (name, city, region, type, lat, lng, time_zone, fajr_time) on public.mosques to authenticated;

create policy mosques_select on public.mosques
  for select to authenticated
  using (status = 'approved' or created_by = (select auth.uid()) or private.is_mosque_staff(id));
create policy mosques_insert_own on public.mosques
  for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'pending');
create policy mosques_update_imam on public.mosques
  for update to authenticated
  using (private.is_mosque_imam(id)) with check (private.is_mosque_imam(id));

-- ---------------------------------------------------------------------------
-- mosque_staff: staff see their mosque's staff list; the imam adds/removes assistants (max 4, trigger);
-- an assistant may remove himself. The imam row is created by trigger when a mosque is registered.
-- ---------------------------------------------------------------------------
grant select, delete on public.mosque_staff to authenticated;
grant insert (mosque_id, user_id, role) on public.mosque_staff to authenticated;

create policy mosque_staff_select on public.mosque_staff
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_mosque_staff(mosque_id));
create policy mosque_staff_insert_assistant on public.mosque_staff
  for insert to authenticated
  with check (role = 'assistant' and user_id <> (select auth.uid()) and private.is_mosque_imam(mosque_id));
create policy mosque_staff_delete_assistant on public.mosque_staff
  for delete to authenticated
  using (role = 'assistant' and (user_id = (select auth.uid()) or private.is_mosque_imam(mosque_id)));

-- ---------------------------------------------------------------------------
-- mosque_secrets: read-only, and only for staff of that mosque. Never readable by guardians.
-- ---------------------------------------------------------------------------
grant select on public.mosque_secrets to authenticated;

create policy mosque_secrets_select_staff on public.mosque_secrets
  for select to authenticated using (private.is_mosque_staff(mosque_id));

-- ---------------------------------------------------------------------------
-- children: guardians manage only their own children. Staff can read children who attended their mosque.
-- guardian_id and id cannot be changed after insert (no update privilege on those columns).
-- ---------------------------------------------------------------------------
grant select, delete on public.children to authenticated;
grant insert (id, first_name, father_name, age, country, primary_mosque_id, guardian_id) on public.children to authenticated;
grant update (first_name, father_name, age, country, primary_mosque_id) on public.children to authenticated;

create policy children_select on public.children
  for select to authenticated
  using (guardian_id = (select auth.uid()) or private.staff_can_see_child(id));
create policy children_insert_own on public.children
  for insert to authenticated with check (guardian_id = (select auth.uid()));
create policy children_update_own on public.children
  for update to authenticated
  using (guardian_id = (select auth.uid())) with check (guardian_id = (select auth.uid()));
create policy children_delete_own on public.children
  for delete to authenticated using (guardian_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- attendance: read-only for clients. Guardians see their children's rows; staff see all rows of children
-- who attended their mosque (the streak is global, D1). Inserts go through submit-scans / staff-mark.
-- ---------------------------------------------------------------------------
grant select on public.attendance to authenticated;

create policy attendance_select on public.attendance
  for select to authenticated
  using (private.is_guardian_of(child_id) or private.staff_can_see_child(child_id));
