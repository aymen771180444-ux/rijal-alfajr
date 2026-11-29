-- C-03 / v0.1: core schema for Rijal Al-Fajr.
-- Tables follow docs/CONTRACTS.md (Database section). RLS and grants live in the next migration.
-- Down (manual): drop table public.attendance, public.children, public.mosque_secrets,
--   public.mosque_staff, public.mosques, public.guardians; drop schema private cascade;

-- Helper schema that PostgREST does not expose (not in the API's exposed schemas).
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Guardians: one row per auth user (anonymous allowed). Contact is optional and never visible to staff.
create table public.guardians (
  id         uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  contact    text check (contact is null or char_length(contact) <= 200),
  created_at timestamptz not null default now()
);

create table public.mosques (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 120),
  city       text not null check (char_length(btrim(city)) between 1 and 80),
  country    text not null check (country ~ '^[A-Z]{2}$'),
  region     text not null check (char_length(btrim(region)) between 1 and 80),
  type       text not null check (type in ('jami', 'masjid', 'musalla')),
  lat        double precision not null check (lat between -90 and 90),
  lng        double precision not null check (lng between -180 and 180),
  time_zone  text not null,
  fajr_time  text not null check (fajr_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  status     text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index mosques_status_idx on public.mosques (status);
create index mosques_created_by_idx on public.mosques (created_by);

create table public.mosque_staff (
  mosque_id  uuid not null references public.mosques (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null check (role in ('imam', 'assistant')),
  created_at timestamptz not null default now(),
  primary key (mosque_id, user_id)
);
create unique index mosque_staff_one_imam_idx on public.mosque_staff (mosque_id) where role = 'imam';
create index mosque_staff_user_idx on public.mosque_staff (user_id);

-- 32-byte TOTP secret, generated server-side when a mosque is approved (trigger in a later migration).
create table public.mosque_secrets (
  mosque_id  uuid primary key references public.mosques (id) on delete cascade,
  secret     bytea not null default extensions.gen_random_bytes(32) check (octet_length(secret) = 32),
  created_at timestamptz not null default now()
);

create table public.children (
  id                uuid primary key, -- created on device; also the pocket-card id
  first_name        text not null check (char_length(btrim(first_name)) between 1 and 50),
  father_name       text not null check (char_length(btrim(father_name)) between 1 and 50),
  age               smallint not null check (age between 3 and 18),
  country           text not null check (country ~ '^[A-Z]{2}$'),
  primary_mosque_id uuid references public.mosques (id) on delete set null,
  guardian_id       uuid not null default auth.uid() references public.guardians (id) on delete cascade,
  created_at        timestamptz not null default now()
);
create index children_guardian_idx on public.children (guardian_id);
create index children_primary_mosque_idx on public.children (primary_mosque_id);

-- One attendance per (child_id, date). Written only by Edge Functions (service role).
-- mosque_id uses ON DELETE RESTRICT: a streak day is never lost because a mosque row goes away (D1).
create table public.attendance (
  id          uuid primary key,
  child_id    uuid not null references public.children (id) on delete cascade,
  mosque_id   uuid not null references public.mosques (id) on delete restrict,
  date        date not null, -- local date in the mosque time zone
  source      text not null check (source in ('child_scan', 'card_scan', 'manual')),
  scanned_at  timestamptz not null,
  totp_step   bigint,
  totp_code   text,
  recorded_by uuid references auth.users (id) on delete set null,
  status      text not null default 'confirmed' check (status in ('pending', 'confirmed', 'rejected')),
  created_at  timestamptz not null default now(),
  constraint attendance_child_date_key unique (child_id, date),
  constraint attendance_source_fields check (
    (source = 'child_scan' and totp_step is not null and totp_code is not null and recorded_by is null)
    or (source in ('card_scan', 'manual') and totp_step is null and totp_code is null)
  )
);
create index attendance_mosque_date_idx on public.attendance (mosque_id, date);
create index attendance_recorded_by_idx on public.attendance (recorded_by);
