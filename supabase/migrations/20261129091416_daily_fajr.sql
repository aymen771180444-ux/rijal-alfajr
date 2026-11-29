-- C-08 / D35: automatic daily Fajr time.
--   fajr_mode       'auto'  = Fajr computed every day from lat/lng with fajr_method + fajr_offset_min
--                             (packages/core/src/fajr.ts), fajr_time kept as polar-day fallback;
--                   'fixed' = fajr_time every day (behaviour before C-08).
--   fajr_method     twilight-angle method name (list must match FAJR_METHODS in fajr.ts).
--   fajr_offset_min imam correction in minutes, -30..+60.
-- Existing rows become 'fixed' (the column is added with default 'fixed', then the default for new rows
-- changes to 'auto'), so nothing changes for them.
-- Clients may insert/update the three columns; who may do it is unchanged (RLS: creator inserts,
-- imam updates). service_role already has SELECT on the whole table.
-- Down (manual):
--   revoke insert (fajr_mode, fajr_method, fajr_offset_min), update (fajr_mode, fajr_method, fajr_offset_min)
--     on public.mosques from authenticated;
--   alter table public.mosques drop column fajr_offset_min, drop column fajr_method, drop column fajr_mode;

alter table public.mosques
  add column fajr_mode text not null default 'fixed'
    constraint mosques_fajr_mode_check check (fajr_mode in ('auto', 'fixed')),
  add column fajr_method text not null default 'MWL'
    constraint mosques_fajr_method_check check (fajr_method in (
      'MWL', 'ISNA', 'Egypt', 'UmmAlQura', 'Karachi', 'Dubai', 'Kuwait', 'Qatar', 'Singapore',
      'Turkey', 'Morocco', 'Algeria', 'Tunisia', 'France', 'MoonsightingCommittee'
    )),
  add column fajr_offset_min smallint not null default 0
    constraint mosques_fajr_offset_min_check check (fajr_offset_min between -30 and 60);

alter table public.mosques alter column fajr_mode set default 'auto';

grant insert (fajr_mode, fajr_method, fajr_offset_min) on public.mosques to authenticated;
grant update (fajr_mode, fajr_method, fajr_offset_min) on public.mosques to authenticated;
