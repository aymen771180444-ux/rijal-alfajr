# C-06: Offline sync, independent test pass, deploy the demo
Lane: C · Status: done · Plan: v1.4 · Depends on: C-03, C-04, C-05, U-01 · Estimate: 1 session
Agent / model / effort: core-logic · opus · high (sync) → tester · sonnet · medium (verification)

## Goal
Pending days reliably reach the server, the whole demo survives an independent test pass, and it is live on two public links.

## Context (self-contained)
- Family app stores scans in Dexie as pending. On app start, on `online` and every few minutes while open: POST the batch to `submit-scans`.
  Mark each row confirmed/rejected from the per-row answer. Retry with exponential backoff. Never delete a pending row before an answer.
- Clock offset: call `time` on start/online; store `offsetMs` and use it for every code check.
- 7-day rule: if the last successful sync is older than 7 days, block new scans and show "connect to the internet to keep your streak";
  daily reminder banner.
- Service worker update must not lose pending rows (prompt to reload; never clear IndexedDB).
- Deploy: two Vercel projects (family, mosque) from the GitHub repo; env vars set in Vercel by the owner (names from `.env.example`).
- Carried over from C-04/C-05 (manager, 2026-11-29): dedupe the two i18next copies in node_modules (core declares ^25, react-i18next pulled 27);
  split the large bundles (family ~693 kB, mosque ~832 kB: lazy-load Leaflet + register screen, qr-scanner already split);
  family `lastSyncAt` meta key is ready but unused; children with `synced:false` already retry on start/online.
- From C-08 (manager): the family app must refresh cached mosques (time zone, Fajr mode/method/offset) on start/online, not only on first scan.
  Dev has ~35 anonymous users from local testing (every fresh browser signs in); consider an automatic cleanup of empty anonymous accounts later.
- Tester checks every row of the blind-spot table: wrong clock, Safari 7-day eviction prompt, double scan, failed sync, update with pending days,
  DST/day boundary, denied camera, folded card, Arabic names, RTL, siblings.

## Files to touch
`packages/core/src/sync.ts` (+ tests), `apps/family/src/sync/**`, `vercel.json` per app, `README.md` (how to run and deploy).

## Steps
- [x] 1. Sync queue + offset + 7-day rule, with unit tests using a fake server.
- [x] 2. E2E: scan offline → go online → confirmed.
- [x] 3. Tester pass; manager triages defects into new C- tasks if needed.
- [x] 4. Deploy and tag `v0.1.0`.

## Done when (verifiable)
- [x] Two live links work (owner confirmed 2026-12-14). The real iPhone + Android check (install, camera, scan) continues in U-06.
- [x] Tester report shows no open critical defect.
- [x] Git tag `v0.1.0` exists.

## Owner notes
- ✅ الروابط عملت بنجاح وانت تعلم ذلك لماذا لم يتم تحديد المهمه كمنجزه؟
- 
## Manager reply
(2026-11-30) Steps 1–2 done. What changed: core `sync.ts` (batching ≤100, per-row mapping, backoff 10 s→10 min ±20%, 7-day rule, clock offset; 29 tests); family `src/sync/**` (runs on start/online/after scan/every 3 min; uploads unsynced children first; refreshes cached mosques; `lastSyncAt` only after a clean sync); 7-day block screen + daily reminder banner (Arabic plurals); both apps `registerType: 'prompt'` with a reload banner (IndexedDB never cleared); i18next deduped to 27.2.10; bundles split (family 784→460 kB, mosque 971→570 kB raw; supabase-js, map, wizard, print, scanner lazy); `vercel.json` per app; README run/test/deploy.
Decisions by the manager: 7-day rule counts from first launch (`firstSeenAt`) before the first sync; rejected days disappear silently (no punishment, D-rules); supabase-js lazy-loaded; lazy chunks warmed at start so offline scans work on first visit.
Manager checks: build, 151 unit tests (100% lines), lint, prettier clean; one i18next copy; Playwright 93 passed / 7 skipped (Chromium-only); screenshots reviewed (pending badge in Arabic).
(2026-11-30) Step 3 done: tester pass (blind-spot table all covered; 23 unit + 33 e2e tests added). No critical defect; 3 major + 5 minor triaged into C-10 (D39 added). Deploy (step 4) waits for C-10.
(2026-11-30) Step 4 done: the owner created the two Vercel projects (the MCP connection got 403 on project creation) and set the two env vars.
Live: family https://rijal-alfajr-two.vercel.app · mosque https://rijal-alfajr-pkcm.vercel.app
Manager checks on the live links: both load, service worker registered, manifest served, bundles point at the dev Supabase project, `time` reachable; a child registered through the live family wizard reached the dev database (test row and its anonymous user deleted afterwards). Tag `v0.1.0` pushed. Remaining: real iPhone + Android test → U-06.

أصبح العرض التجريبي على الإنترنت، وتحققت بنفسي من الرابطين: يفتحان ويعملان، وسجّلت طفلاً تجريبياً من الرابط الحقيقي فوصل إلى قاعدة البيانات ثم حذفته.
- تطبيق العائلة: https://rijal-alfajr-two.vercel.app
- تطبيق المسجد: https://rijal-alfajr-pkcm.vercel.app
بقي اختبارك على آيفون وأندرويد حقيقيين (المهمة U-06). الحالة: review.
(2026-12-14) معك حق، وأعتذر. كان آخر بند «يعمل على آيفون وأندرويد حقيقيين»، فتركت المهمة «مراجعة» حتى تجرّبه. هذا خطأ في التنظيم: البند نفسه موجود في مهمتك U-06.
الآن: أكدتَ أن الروابط تعمل، فأغلقت المهمة ✅، ونقلت فحص الهاتفين (التثبيت، الكاميرا، المسح) إلى U-06 وحدها. الحالة: done.
