# C-10: Fix the defects found by the C-06 tester pass
Lane: C · Status: done · Plan: v1.4 · Depends on: C-06 (steps 1–3) · Estimate: 1 session
Agent / model / effort: core-logic + backend · opus · high

## Goal
No pending day is ever lost or blocked by mistake, siblings can undo a wrong tick, and failures show a clear message instead of a blank or misleading screen — before the v0.1.0 demo.

## Context (self-contained)
- Monorepo: `apps/family`, `apps/mosque` (Vite + React PWAs), `packages/core` (pure TS, also imported by Supabase Edge Functions in Deno),
  `supabase/functions/*` (Edge Functions on the dev project `dsnjvvddxfoytzvjrjpc` only; never touch any other project; never print keys).
- Rule (CLAUDE.md): the streak belongs to the child and never resets because of the app; no punishments; gentle anti-cheat.
- The family app stores scans in Dexie as `pending`, syncs to `submit-scans` (per-row answer confirmed/rejected), applies a clock offset from
  the `time` function, and blocks new scans when the last clean sync is older than 7 days (core `sync.ts`, `apps/family/src/sync/**`).
- Tester tests already exist and mark the bugs: `apps/family/e2e/tester-blindspots.spec.ts` (`test.fail` for D-2, D-4, D-5),
  `packages/core/src/blindspots.tester.test.ts` ("KNOWN GAP" tests for D-8). When a bug is fixed, turn its `test.fail` / known-gap test into a normal passing test.

Defects to fix:
- **D-1 (major) — pending days expire on the server.** `supabase/functions/submit-scans/index.ts` rejects scans older than 7 days from
  `scannedAt` (`MAX_AGE_MS`), while the client counts 7 days from `lastSyncAt`. Scan on day 1, reconnect on day 9 → day 1 is rejected `too_old`.
  Fix (manager decision): the server accepts scans up to **30 days** old (`MAX_AGE_MS = 30 d`); the client's 7-day block stays as is.
  Redeploy `submit-scans` to dev and re-run `supabase/tests/edge-functions.test.mjs` smoke (setup/cleanup print SQL for the manager).
- **D-2 (major) — a rejected day blocks a re-scan.** `apps/family/src/lib/scan.ts` `commitScan` treats a `rejected` row for (child, date) as
  "already counted". Fix: ignore rejected rows there (a new pending row is created); keep the rejected row for history.
- **D-3 (major) — no undo for siblings.** After a scan, on the done screen and on Home for today, offer "Undo" per child for rows that are still
  `pending` and from today (mosque date). Undo deletes only that pending row (never a confirmed one). For rows already sent, no undo in v0.1.
- **D-4 (minor) — clock never calibrated.** If `time` never succeeded, retry it before each scan (short timeout) and on each sync; if it still
  fails, keep the scan pending but show "will be checked when online" instead of the full celebration-as-confirmed (celebration may stay, wording must not claim success).
  Refresh the offset on every successful sync, not only on start/online.
- **D-5 (minor) — IndexedDB unavailable = blank screen.** Catch the start-up failure in `apps/family/src/App.tsx` and show a friendly screen
  ("storage is blocked; turn off private mode / allow site data") in ar/en/fr.
- **D-6 (minor) — a child that never uploads blocks scans while online.** Held-back rows of a child whose upload failed with a permanent error
  should not keep `lastSyncAt` from moving; only network/5xx failures count as "not clean".
- **D-7 (minor) — mosque camera message.** `mosque.scan.noCamera` must explain how to allow the camera on iPhone and Android and offer "Try again", like the family app.
- **D-8 (minor) — name normalization.** `packages/core/src/normalize.ts`: also unify `عبد الله`/`عبدالله` (remove the space after «عبد»),
  `ؤ`→`و`, `ئ`→`ي`, Persian `ی`→`ي` and `ک`→`ك`. Family app: warn (not block) when adding a child whose normalized first + father name equals an existing child.

Owner items (from C-09 owner notes, 2026-11-30):
- **D-9 — first scan links the child to the mosque, reliably.** Today `apps/family/src/lib/scan.ts` sets `primaryMosqueId` on the first scan only
  when the mosque is already cached, and `pushPrimaryMosque` is best-effort (lost when offline). Fix: set it on the first scan even for an
  uncached mosque, mark the child "primary not synced", and push it during sync (retry until the server has it). The child belongs to that mosque from day one.
- **D-10 — keep and implement the mosque-switch rule (D21).** The child moves to another primary mosque automatically after 14 confirmed
  attendance days at that other mosque with no confirmed day at the current primary in between (or by choice in the guardian area). Pure rule in
  `packages/core` with tests; applied in the family sync after rows are confirmed; pushed like D-9.
- **D-11 — imam notice.** In the mosque app's today list (Home), a small note: «some children who scanned offline appear only after their phone
  connects to the internet» (ar/en/fr).

All new text via i18n (ar/en/fr, Arabic first, RTL, Arabic plurals where counts appear).

## Files to touch
`supabase/functions/submit-scans/index.ts`, `packages/core/src/{normalize.ts,normalize.test.ts,sync.ts,sync.test.ts,blindspots.tester.test.ts}`,
`apps/family/src/**`, `apps/family/e2e/**`, `apps/mosque/src/i18n/*.json`, `apps/mosque/src/screens/*` (camera message + D-11 note), `apps/mosque/e2e/**`.

## Steps
- [x] 1. D-1 server limit + redeploy + edge smoke.
- [x] 2. D-2, D-3, D-6 in the family scan/sync code with e2e.
- [x] 3. D-4, D-5, D-7, D-8 with tests.
- [x] 3b. D-9, D-10, D-11 with tests.
- [x] 4. Remove `test.fail` markers for fixed bugs; all checks pass.

## Done when (verifiable)
- [x] Every D-1…D-11 has a test that passes (no `test.fail` left for them).
- [x] `npm run build`, `npm test`, `npm run lint`, `npx prettier --check apps packages scripts`, `npx playwright test` pass.
- [x] Edge smoke on dev passes after redeploy.

## Owner notes
(اكتب هنا بالعربية أو الإنجليزية: النتائج، المشاكل، الأسئلة.)

## Manager reply
(The manager answers here, in Arabic, at the next session.)
(2026-11-30) What changed: D-1 server 30-day limit (D39); D-2 rejected rows ignored by commitScan; D-3 Undo per child on the done screen and on Home (pending, today, not in flight; rows now sent when the child leaves the done screen); D-4 clock retried before scans and on each sync, uncalibrated scans held back and corrected, "will be checked when online"; D-5 StorageBlockedScreen; D-6 `isTransientStatus` (4xx child upload no longer blocks); D-7 mosque camera help + Try again (in `ScanSheet.tsx`); D-8 normalize ؤ/ئ/ی/ک/«عبد X» + duplicate-child warning; D-9 primary mosque set on first scan offline and pushed during sync; D-10 `primary.ts` (D21, 14 confirmed days); D-11 imam note under today's list.
Manager: redeployed `submit-scans` v3 to dev; CONTRACTS updated (sync, normalization, clock).
Manager checks: build, 191 unit tests, lint, prettier clean; Playwright 185 passed / 12 skipped (one mosque screenshot test flaky once, passed on re-run); edge tests on dev ALL PASSED (31-day row too_old, 8-day row not too_old); test data cleaned up.
Open for later (not blocking the demo): D21 "switch by choice" screen in the guardian area; a first scan of a bogus mosque QR becomes the primary until D-10 corrects it.

أنجز المساعد C-10 وتحققت بنفسي: كل الاختبارات ناجحة (191 اختبار منطق و185 اختبار واجهة)، ورفعت تعديل الخادم وجرّبته على الخادم الحقيقي للتطوير: يوم مسجّل قبل 8 أيام لم يعد يُرفض بسبب القِدَم.
الجديد: لا يضيع يوم بسبب تأخر الاتصال (حتى 30 يوماً)؛ إعادة المسح بعد رفض تعمل؛ زر «تراجع» لكل أخ؛ رسالة واضحة إن كانت ساعة الهاتف لم تُضبط بعد؛ شاشة تشرح إن كان المتصفح يمنع الحفظ؛ شرح السماح بالكاميرا في تطبيق المسجد؛ «عبد الله» و«عبدالله» اسم واحد مع تنبيه عند تكرار الطفل؛ ربط الطفل بالمسجد من أول مسح؛ والانتقال لمسجد آخر بعد 14 يوماً؛ وتنبيه للإمام في قائمة اليوم.
ما بقي لاحقاً (ليس عاجلاً): شاشة لاختيار المسجد يدوياً من منطقة وليّ الأمر. الحالة: review.
(2026-12-14) أغلقت المهمة ✅: الإصلاحات منشورة على الرابطين منذ C-06 وكل الاختبارات ناجحة. الحالة: done.
