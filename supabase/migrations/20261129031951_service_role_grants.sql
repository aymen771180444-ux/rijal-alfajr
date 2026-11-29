-- C-03 / v0.1: least-privilege grants for the Edge Functions' service_role client.
-- service_role bypasses RLS but still needs table privileges; on this project new tables only give it
-- REFERENCES/TRIGGER/TRUNCATE by default. Grants match exactly what submit-scans and staff-mark do:
--   lookups: children, mosques, mosque_secrets, mosque_staff (SELECT)
--   writes:  attendance (SELECT + INSERT; never UPDATE/DELETE: no editing past days, D19)
-- guardians: no access (contact is never needed server-side).
-- Down (manual): revoke select on public.children, public.mosques, public.mosque_secrets,
--   public.mosque_staff from service_role; revoke select, insert on public.attendance from service_role;
grant select on public.children, public.mosques, public.mosque_secrets, public.mosque_staff to service_role;
grant select, insert on public.attendance to service_role;
