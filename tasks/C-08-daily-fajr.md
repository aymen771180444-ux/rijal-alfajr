# C-08: Automatic daily Fajr time (core + server)
Lane: C · Status: done · Plan: v1.4 · Depends on: C-07 · Estimate: 1 session
Agent / model / effort: core-logic + backend · opus · high

## Goal
Each mosque's Fajr time is computed automatically for every day from its location, so the attendance window follows the real Fajr all year without the imam touching anything.

## Context (self-contained)
- Today each mosque stores one fixed `fajr_time` 'HH:mm'. Fajr moves by up to ~90 minutes over a year, so a fixed time breaks the ±60 min window within weeks.
- Decision D35: Fajr is computed daily from `lat/lng` with a calculation method chosen by country, plus an imam offset in minutes (−30…+60).
  At registration the app proposes today's Fajr and asks "Is Fajr at HH:mm?"; a correction is stored as the offset. A fixed manual time stays possible.
- Core (`packages/core/src`), new `fajr.ts`, **no imports** (Supabase Edge Functions in Deno import core files directly):
  - Solar position (NOAA/Meeus-style declination + equation of time) → time when the sun is `angle` degrees below the horizon before sunrise.
  - Methods (twilight angle for Fajr): MWL 18°, ISNA 15°, Egypt 19.5°, UmmAlQura 18.5°, Karachi 18°, Dubai 18.2°, Kuwait 18°, Qatar 18°,
    Singapore 20°, Turkey 18°, Morocco 19°, Algeria 18°, Tunisia 18°, France (UOIF) 12°, MoonsightingCommittee 18°. `defaultMethodFor(country)`
    maps countries to methods (e.g. SA→UmmAlQura, EG/SY/LB/IQ/SD/LY/YE→Egypt, MA→Morocco, DZ→Algeria, TN→Tunisia, TR→Turkey, PK/IN/BD→Karachi,
    US/CA→ISNA, AE→Dubai, KW→Kuwait, QA/BH/OM→Qatar, FR→France, GB/IE→MoonsightingCommittee, others→MWL).
  - High latitudes (no astronomical Fajr in summer): fall back to "one seventh of the night" before sunrise.
  - `fajrTimeOn(localDate, cfg)` → 'HH:mm' in the mosque time zone, where `cfg = { timeZone, fajrMode: 'auto'|'fixed', fajrTime, lat, lng, fajrMethod, fajrOffsetMin }`.
  - Update `window.ts` so `windowStatus`, `isInWindow`, `localDateFor`, `nextWindowStart` use the Fajr of the date they evaluate (keep D29 midnight
    rules and DST handling via `Intl` only). Keep backward compatibility: a config with only `{ timeZone, fajrTime }` behaves exactly as today.
  - Unit tests: compare with reference values from the `adhan` npm library (dev-only; install it as a devDependency of `packages/core` if missing)
    within ±2 min for ≥ 12 cities (Algiers, Riyadh, Cairo, Sanaa, Rabat, Istanbul, Karachi, Jakarta, Paris, London, New York, Toronto) on
    4 dates (solstices + equinoxes); high-latitude fallback (Oslo, June); DST days; coverage stays ≥ 90%.
- Server (`supabase/`), new migration:
  - `mosques` add `fajr_mode text not null default 'auto' check (fajr_mode in ('auto','fixed'))`, `fajr_method text not null default 'MWL'`
    (check against the method list), `fajr_offset_min smallint not null default 0 check (between -30 and 60)`; existing rows get `fajr_mode = 'fixed'`
    so nothing changes for them. Column grants: clients may insert/update these three (imam only, via existing RLS).
  - `submit-scans` and `staff-mark` select the new columns and pass the full config to core (they already import `packages/core/src/window.ts`).
    Redeploy both to the dev project (`dsnjvvddxfoytzvjrjpc` only) and re-run `supabase/tests/edge-functions.test.mjs` (smoke/setup/run/outside/cleanup;
    setup/cleanup print SQL for the manager — run it via MCP `execute_sql` on dev).
- Apps: only the data layer, so the new fields flow through: `apps/mosque/src/lib/{api.ts,db.ts}` (select/insert the new columns; registration
  still sends `fajr_time` = today's computed time), `apps/family/src/lib/{supabase.ts,db.ts,stats.ts}` (cache `lat,lng,fajr_mode,fajr_method,
  fajr_offset_min`). No screen changes (that is C-09). Every place that called window functions with `{ timeZone, fajrTime }` passes the full config.
- Never touch the other Supabase project ("aymen Project"). Never print keys or the service key.

## Files to touch
`packages/core/src/{fajr.ts,fajr.test.ts,window.ts,window.test.ts,types.ts,index.ts}`, `packages/core/package.json` (devDependency only),
`supabase/migrations/<new>.sql`, `supabase/functions/{submit-scans,staff-mark}/index.ts`, `supabase/functions/_shared/http.ts`,
`supabase/tests/edge-functions.test.mjs`, `apps/mosque/src/lib/{api.ts,db.ts}`, `apps/family/src/lib/{supabase.ts,db.ts,stats.ts}`.

## Steps
- [x] 1. `fajr.ts` + tests against `adhan` reference values.
- [x] 2. `window.ts` uses the daily Fajr; all existing window tests still pass.
- [x] 3. Migration + Edge Functions redeployed on dev; edge tests pass.
- [x] 4. App data layers carry the new fields; `npm run build`, `npm test`, `npm run lint`, `npx playwright test` pass.

## Done when (verifiable)
- [x] Unit tests: computed Fajr within ±2 min of `adhan` for every reference city/date; coverage ≥ 90%.
- [x] Edge tests on dev pass with an `auto` mosque (window follows today's computed Fajr).
- [x] All app tests still pass.

## Owner notes
(اكتب هنا بالعربية أو الإنجليزية: النتائج، المشاكل، الأسئلة.)

## Manager reply
(The manager answers here, in Arabic, at the next session.)
(2026-11-29) What changed: core `fajr.ts` (15 methods, country map, high-latitude floor, `fajrTimeOn`, `defaultMethodFor`, `fajrOffsetFor`), `window.ts` uses the daily Fajr; migration `20261129091416_daily_fajr` (fajr_mode/method/offset; existing mosques = fixed); `submit-scans` v2 and `staff-mark` v3 redeployed; app data layers carry the new fields; mosque registration fills method/offset via `withDailyFajr()`.
Deviations accepted by the manager: `tsconfig.base.json` allowImportingTsExtensions; vitest coverage include; mosque e2e insert keys; ID/MY/SG/BN → Singapore; Prettier on touched server files. CONTRACTS updated by the manager.
Manager checks: 122 unit tests, coverage 100% lines (fajr 99.2% branches); max deviation vs adhan 1 min over all of 2026; build, lint, prettier clean; Playwright 62/62; edge smoke passes; spot check Yarim 2026-11-29 = 04:48, Algiers = 06:08.
For C-09: mosque Home must show `fajrTimeOn(today, mosque)`; family app should refresh cached mosques on start/online (C-06).

أنجز المساعد حساب وقت الفجر التلقائي، وتحققت بنفسي: 122 اختباراً ناجحاً، والفرق عن المكتبة المرجعية دقيقة واحدة على الأكثر في كل مدن الاختبار طوال سنة 2026.
جرّبت مسجدك: الفجر في يريم اليوم 04:48، وفي 21 يونيو 04:08، وفي 21 ديسمبر 04:59. والخادم يفتح نافذة الحضور حسب فجر كل يوم.
مسجدك والمسجد التجريبي بقيا على الوقت الثابت كما كانا. الواجهات (تأكيد الوقت عند التسجيل) في C-09. الحالة: done.
