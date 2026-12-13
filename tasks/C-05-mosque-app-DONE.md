# C-05: Mosque app screens
Lane: C · Status: done · Plan: v1.4 · Depends on: C-02 · Estimate: 1 session
Agent / model / effort: ui-builder · sonnet · medium

## Goal
An imam can register his mosque, show the rotating code at Fajr, and see who attended — including kids without phones.

## Context (self-contained)
- Register mosque: country dropdown → province/state dropdown (from a static list per country; free text if a country has no list yet)
  → mosque name and city as text → type (jami / masjid / musalla) → pin on a map → photo → imam WhatsApp number. Status "pending" until approved.
- Settings: Fajr time 'HH:mm' (imam confirms; we may suggest one), mosque time zone (auto from the pin, editable), up to 4 assistants (later task).
- Code screen: inside the window (Fajr ± 60 min, mosque time) show a big QR `RAF1|mosqueId|step|code`, refreshing every 30 s,
  with a thin progress ring. Outside the window show a countdown to the next opening — no code.
  Code generated offline from the stored mosque secret (`generateCode` from packages/core). Screen stays awake (Wake Lock API where supported).
- Today list: children present today (first name, father's name, age, streak), newest first.
- Card scan: imam scans a pocket card `RAFC1|childId` → marks present via `staff-mark`.
- Manual add: search by first name + father's name + age + country (normalized Arabic), mark present for today only.
- Window only (D31): card scan and manual add are available only inside the window, like the code. Outside it the screen shows only
  the countdown; the today list stays readable. The server also rejects with `outside_window` (422), so show a gentle message for it.
- All text via i18n (ar/en/fr), RTL first, iOS-style.

## Files to touch
`apps/mosque/src/**`, `apps/mosque/e2e/**`, new keys in `packages/core/src/i18n/*.json`, `packages/core/src/data/regions/*.json`.

## Steps
- [x] 1. Registration flow with dropdowns and map pin.
- [x] 2. Code screen with countdown and wake lock.
- [x] 3. Today list, card scan, manual search/add.
- [x] 4. Playwright with a mocked clock: before window → countdown; inside → code changes every 30 s.

## Done when (verifiable)
- [x] Playwright passes on Chromium and WebKit, including the mocked-clock test (manager re-run: 22/22).
- [x] Code works with the network off (e2e with `setOffline(true)`).
- [x] Screenshots correct in ar/en/fr (`apps/mosque/e2e/screenshots/`; manager checked Arabic RTL).

## Owner notes

## Manager reply
(2026-11-29) What changed: `apps/mosque/src/{App.tsx,styles.css,i18n/*,lib/*,components/*,screens/*}`, `apps/mosque/e2e/*` (smoke now mocked), `packages/core/src/data/regions/*.json` (23 countries).
Not built in v0.1: mosque photo and imam WhatsApp (no columns yet; shown as "coming soon"); streak column in the today list shows "—" (needs a server view later); region stored in English. Main bundle 832 kB (250 kB gzip) — split later in C-06.
Manager checks on dev (rolled back): registering a mosque sets `created_by` = caller, status `pending`, creator becomes imam, no secret until approval; the `attendance → children` embed resolves (single FK).

أنجز المساعد تطبيق المسجد، وتحققت بنفسي: البناء سليم، وlint نظيف، و22 اختباراً من 22 ناجحة على متصفحي Chrome وSafari. رأيت الصور بالعربية: الاتجاه من اليمين لليسار صحيح، والرمز يظهر داخل النافذة فقط، وخارجها عدّاد تنازلي دون أزرار.
تحققت أيضاً على قاعدة البيانات الحقيقية (بتجربة أُلغيت بعدها): تسجيل مسجد يجعل صاحبه إماماً، ويبقى «بانتظار الموافقة»، ولا يُنشأ الرمز السري إلا بعد الموافقة.
لم يُبنَ بعد: صورة المسجد ورقم واتساب الإمام (لا مكان لهما في قاعدة البيانات الآن)، وعمود المواظبة في قائمة اليوم يظهر «—» مؤقتاً.
التجربة على هاتفك ستكون بعد C-06 (رفع التطبيق على رابط). الحالة: review.
(2026-12-14) أغلقت المهمة ✅: تطبيق المسجد يعمل على الرابط الحقيقي منذ C-06، وأكدتَ أن الروابط تعمل. فحص المسح بهاتف حقيقي في U-06. الحالة: done.
