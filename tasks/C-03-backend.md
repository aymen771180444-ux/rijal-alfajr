# C-03: Supabase schema, RLS, Edge Functions
Lane: C · Status: doing · Plan: v1.4 · Depends on: C-01, U-01 · Estimate: 1 session
Agent / model / effort: backend · opus · high

## Goal
A secure dev database and three server functions the demo needs.

## Context (self-contained)
Tables: `guardians`, `children (id, first_name, father_name, age, country, primary_mosque_id, guardian_id)`,
`mosques (id, name, city, country, region, type, lat, lng, time_zone, fajr_time, status)`, `mosque_staff (mosque_id, user_id, role imam|assistant)`,
`mosque_secrets (mosque_id, secret)`, `attendance (id, child_id, mosque_id, date, source, scanned_at, totp_step, recorded_by, status)` with unique (child_id, date).
Auth: Supabase anonymous sign-in (linking Google/email later and optional). Max 4 assistants per mosque.
Privacy: guardians see only their children; staff see first name, father's name, age and streak of children who attended their mosque;
guardian contact never visible to staff; `mosque_secrets` readable by that mosque's staff only, never by guardians.
Functions: `time` (returns server UTC ms), `submit-scans` (batch of child scans → per-row confirmed/rejected using the shared TOTP check
and the 7-day rule), `staff-mark` (card scan or manual add by staff, same day only, recorded_by = staff id).
For the demo, mosques can be set to `approved` by a seed script; the admin approval flow comes later.

## Files to touch
`supabase/migrations/*`, `supabase/functions/{time,submit-scans,staff-mark}/*`, `supabase/seed.sql`, `supabase/tests/*`.

## Steps
- [ ] 1. Migrations with RLS deny-by-default and policies above.
- [ ] 2. SQL tests: a guardian cannot read another guardian's child; a guardian cannot read any secret; staff of mosque A cannot read mosque B.
- [ ] 3. Edge Functions importing logic from `packages/core` (no duplicated TOTP code).
- [ ] 4. Seed: one approved demo mosque (Africa/Algiers) with one imam user.
- [ ] 5. Apply to the dev project; put the URL and anon key names in `.env.example` (values only in the owner's `.env`).

## Done when (verifiable)
- [ ] All SQL policy tests pass.
- [ ] `submit-scans` confirms a valid code, rejects a forged one, and is idempotent for a repeated scan.
- [ ] Supabase advisors show no security warnings.

## Owner notes

## Manager reply
