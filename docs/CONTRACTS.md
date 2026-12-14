# Technical contracts (manager-owned)

Subagents must follow these exactly. To change one, stop and ask the manager.

## Repo layout
```
apps/family/      PWA for child + guardian
apps/mosque/      PWA for imam + assistants
packages/core/    shared TS: types, totp, window, streak, i18n resources, normalize
packages/ui/      shared UI kit (D34): fonts, tokens, Sheet, pickers, list rows, buttons
supabase/         migrations/, functions/ (Edge Functions), seed.sql
tasks/            BOARD.md + task files
docs/             BRIEF, DECISIONS, CONTRACTS, TESTING
```
npm workspaces. Node 20+. `npm test` runs Vitest across packages; `npm run e2e` runs Playwright.

## Core types (packages/core/src/types.ts)
```ts
type CountryCode = string;          // ISO 3166-1 alpha-2
type LocalDate = string;            // 'YYYY-MM-DD' in the MOSQUE time zone

interface Child {
  id: string;                       // uuid, created on device, also the pocket-card id
  firstName: string; fatherName: string; age: number; country: CountryCode;
  primaryMosqueId: string | null;
  guardianId: string;               // auth user id (anonymous allowed)
}

interface Mosque {
  id: string; name: string; city: string; country: CountryCode; region: string; // province/state
  type: 'jami' | 'masjid' | 'musalla';
  lat: number; lng: number; timeZone: string;  // IANA, e.g. 'Africa/Algiers'
  fajrTime: string;                 // 'HH:mm' local: the fixed time, or the time confirmed at registration
  fajrMode?: 'auto' | 'fixed';      // D35; missing = 'fixed' (old cached rows)
  fajrMethod?: string;              // e.g. 'MWL', 'Egypt', 'UmmAlQura' — see defaultMethodFor(country)
  fajrOffsetMin?: number;           // imam correction, −30…+60, auto mode only
  status: 'pending' | 'approved' | 'rejected';
}

type AttendanceSource = 'child_scan' | 'card_scan' | 'manual';
interface Attendance {
  id: string; childId: string; mosqueId: string; date: LocalDate;
  source: AttendanceSource; scannedAt: string;  // ISO UTC
  totpStep?: number; totpCode?: string;         // child_scan only
  recordedBy?: string;                          // card_scan/manual: staff user id
  status: 'pending' | 'confirmed' | 'rejected';
}
```
One attendance per (childId, date). A second scan the same day is a no-op, not an error.

## Rotating code (packages/core/src/totp.ts)
- Each mosque has a 32-byte secret, created server-side at approval, stored in `mosque_secrets` (RLS: staff of that mosque only),
  downloaded once to the mosque device and kept in IndexedDB. Never sent to family apps.
- `step = floor((nowUtcMs + clockOffsetMs) / 30000)`.
- `code = HMAC-SHA256(secret, `${mosqueId}:${step}`)` → first 8 bytes → base32 (13 chars, uppercase).
- QR payload (string): `RAF1|<mosqueId>|<step>|<code>`. QR error correction level **M** on screen.
- Valid if the server recomputes the code for `step` and `|step - serverStep| <= 1` at scan time
  (for offline scans, compare against `scannedAt`, which must itself be within 30 days of the sync, D39).
- Mosque app shows the code only inside the window; otherwise a countdown to the next window opening.
- Clock offset: each app calls the `time` Edge Function on start/online and stores `offsetMs = serverNow - deviceNow`.
  The family app also refreshes it on every sync and retries it before a scan while it was never calibrated; a scan made
  uncalibrated is stored with `clockUnchecked`, held back, corrected by the measured offset, then sent (C-10).

## Pocket card QR
Payload: `RAFC1|<childId>`. Error correction level **H**. Printed size ≥ 3 cm. First name printed under it.

## Demo QR (C-15, D41)
Payload: `RAFD1|<step>` (`encodeDemoQR` / `isDemoQR` in `packages/core/src/qr.ts`). Shown only by the mosque app's demo mode.
It names no mosque and has no code: `parseQR` returns `unknown_prefix` and the server never accepts it. The family app
answers it with a "demo, nothing saved" celebration and stores and sends nothing.

## Window (packages/core/src/window.ts)
`isInWindow(nowUtc, mosque)` → true when local time in `mosque.timeZone` is within [fajr − 60 min, fajr + 60 min].
`localDateFor(nowUtc, mosque)` → the attendance date: the local date of the Fajr whose window contains `nowUtc` (D29). Use `Intl.DateTimeFormat` with `timeZone`; no hand-written DST logic.

### Daily Fajr (D35, from C-08)
`fajrTimeOn(localDate, mosque)` → 'HH:mm': `fajrMode === 'fixed'` → `fajrTime`; `'auto'` → astronomical Fajr for `lat/lng` on that local date
with `fajrMethod` (twilight angle, e.g. MWL 18°, Egypt 19.5°, Umm al-Qura 18.5°, ISNA 15°), rounded to the minute, plus `fajrOffsetMin`.
Every window function uses the Fajr of the date it evaluates; window functions take a `FajrConfig` (a plain `{ timeZone, fajrTime }` still works = fixed).
High latitudes: Fajr is never earlier than sunrise minus a share of the night (1/7 above 48°, else 1/2; MoonsightingCommittee uses its seasonal rule);
if the sun never rises or sets that day, the stored `fajrTime` is used. `fajrOffsetFor(confirmedTime, localDate, cfg)` turns an imam-confirmed time into the offset
(outside −30…+60 → save as `fixed`). `fajr.ts` has no imports; `window.ts` imports `./fajr.ts` with the explicit extension (tsconfig `allowImportingTsExtensions`).

## Streak (packages/core/src/streak.ts)
Input: sorted confirmed + pending dates (and approved excuse dates later). Output: `{ current, longest, total, pendingCount }`.
A day counts toward `current` if pending or confirmed. A missed day (in the child's primary mosque zone) breaks `current` only once
that day's window has closed with no attendance (D28). Today with no attendance yet does not break the run while the window is before/open.
If the child has no primary mosque, the caller uses the zone of the mosque of his last attendance.

## Name normalization (packages/core/src/normalize.ts)
Remove tashkeel and tatweel, unify أ/إ/آ→ا, ى→ي, ة→ه, ؤ→و, ئ→ي, Persian ی→ي and ک→ك, «عبد X»→«عبدX», for comparisons only (never for display). Trim and collapse spaces.
The family app warns (never blocks) when a new child's normalized first + father name equals an existing child.

## Sync
Family app keeps `Attendance` rows in Dexie with `status: 'pending'`. On reconnect: POST batch to Edge Function `submit-scans`.
Response per row: `confirmed` | `rejected` (with reason). Reason `server_error` is transient: keep the row pending and retry; every other reason is final. Retry with backoff; never delete a pending row until the server answers.
If last successful sync > 7 days: still store scans? **No** — show "connect to the internet" and do not accept new scans until synced.
Server accepts a pending scan up to 30 days after `scannedAt` (D39). Batches ≤ 100 rows, oldest first; backoff 10 s → 10 min ±20%.
Unsynced children are uploaded first; a child upload refused with a permanent 4xx does not keep `lastSyncAt` from moving (network/408/429/5xx do).
New rows are sent when the child leaves the done screen, so a sibling tick can be undone first; undo deletes only a today, still-pending,
not-in-flight row. Rejected rows never block a new scan of the same day. Primary mosque: set on the first scan (even offline), pushed during
sync until accepted; auto-switch per D21 = 14 confirmed days at another mosque after the last confirmed day at the current primary (`primary.ts`).

## App i18n and e2e (v0.1)
Shared strings: `packages/core/src/i18n/*.json`. App strings: `apps/<app>/src/i18n/{ar,en,fr}.json`, keys prefixed `family.` / `mosque.`,
passed to `initI18n(appResources)`. Each app reads `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` from the root `.env` (`envDir: '../..'`).
E2E never writes to the real dev project: Supabase calls are mocked with `page.route`. Camera scans are simulated through
`window.__rijalScan(text)`, which feeds the same handler as the camera (safe: the server still verifies every scan).
`E2E_APP=family|mosque npx playwright test` builds and tests one app only.

## Database (Supabase) — minimum for v0.1
Tables: `guardians`, `children`, `mosques`, `mosque_staff (mosque_id, user_id, role: 'imam'|'assistant')`, `mosque_secrets`, `attendance`.
RLS on every table. Guardians see only their children. Staff see children who attended their mosque (first name, father's name, age, streak).
Edge Functions: `time`, `submit-scans`, `staff-mark` (card scan/manual), `notify-owner` (admin alerts, C-16). There is no `approve-mosque`:
mosques are approved at once (D40).

### Mosque status and owner alerts (D40, from C-16)
- `mosques.status`: `approved` (default for every client insert; clients cannot write `status`), `suspended` (owner switch), and legacy
  `pending` / `rejected`. Only `approved` mosques are public and accept scans (`mosque_not_approved` otherwise). Mosque app: `suspended`
  shows `suspended-screen`, never the code.
- Rate limit (trigger `mosques_rate_limit`): per `auth.uid()`, max 3 mosques in 24 h and 5 in total; error `rate_limited` (SQLSTATE 23514).
- `mosques.owner_alerted_at`: null until the owner was e-mailed. An `AFTER INSERT` statement trigger pokes `notify-owner` through pg_net
  (`private.poke_notify_owner`); the URL is the row `private.settings('notify_owner_url')`, set per project outside migrations
  (dev: `https://dsnjvvddxfoytzvjrjpc.supabase.co/functions/v1/notify-owner`). No URL = no poke, registration never fails because of alerts.
- pg_cron jobs: `owner-daily-digest` (`0 5 * * *`, kind `daily`) and `owner-mosque-alert-retry` (`17 * * * *`, kind `mosque`).
- `notify-owner` (verify_jwt = false; does its own checks):
  - `POST {"kind":"mosque"}` → RPC `owner_claim_new_mosques()` (atomic claim + per-mosque admin token), one e-mail; on failure
    `owner_unclaim_mosques(ids)`. `POST {"kind":"daily"}` → `owner_claim_daily_digest(utc_day)` (once per day), `owner_daily_stats()`
    (counts only), one e-mail; on failure `owner_unclaim_daily_digest`. `503 not_configured` (nothing claimed) while secrets are missing.
  - `GET ?m=<mosque id>&t=<48-hex token>` → plain-text status + action link; `&do=suspend|approve` → `owner_set_mosque_status`.
  - Secrets (Edge Function secrets, never in the repo): `RESEND_API_KEY`, `OWNER_EMAIL`, optional `MAIL_FROM`
    (default `Rijal Al-Fajr <onboarding@resend.dev>`).
- All `owner_*` RPCs are `SECURITY DEFINER`, executable by `service_role` only. Tokens and digest log live in `private` (not exposed).
`submit-scans` and `staff-mark` both accept attendance only inside the mosque's Fajr window (D31); outside it the reason is `outside_window`.
