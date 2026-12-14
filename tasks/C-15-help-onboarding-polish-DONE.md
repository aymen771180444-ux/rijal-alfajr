# C-15: Help, first-use tour, contact links and small polish (owner notes from INBOX, C-04, C-09)
Lane: C · Status: done · Plan: v1.4 · Depends on: C-10 · Estimate: 1–2 sessions
Agent / model / effort: ui-builder · opus · high (i18n texts by i18n-writer · sonnet · medium)

## Goal
A new user (child's guardian or imam) understands the app on first use, can get help and contact us from inside the app, and small
annoyances the owner found are fixed.

## Context (self-contained)
- Project «رجال الفجر»: two free PWAs (Vite + React + TS) in one repo: `apps/family` (child scans the mosque QR, streak) and `apps/mosque`
  (imam shows a rotating QR during the Fajr window). Shared code `packages/core`, shared UI kit `packages/ui` (iOS-style sheets, no native selects).
  All user text lives only in `packages/core/src/i18n/{ar,en,fr}.json` (Arabic first, RTL). No photos of children. No in-app sharing.
- Live demo: family https://rijal-alfajr-two.vercel.app · mosque https://rijal-alfajr-pkcm.vercel.app (Supabase dev project only).
- Project accounts: instagram.com/rijal.al.fajr · tiktok.com/@rijal.al.fajr · facebook.com/profile.php?id=61597112097778.
  No support e-mail (owner decision 2026-12-14): contact = the three social accounts above only.

Owner requests (Arabic originals are in INBOX / C-04 / C-09):
1. **Camera denied once → no way back.** Add a clear "Allow camera again" button + short per-browser steps (iOS Safari, Android Chrome).
   Note: once a site is *blocked*, browsers do not show the prompt again from code; the button retries `getUserMedia` (works when the state
   is "prompt") and otherwise shows the steps. Never ask the user to clear site data (that deletes the anonymous account).
2. **First-use tour** in both apps: 3–5 coach marks that highlight each main button with one short sentence; skippable; shown once
   (flag in local storage, wrapped in try/catch); can be replayed from Help.
3. **Help / FAQ screen** in both apps: what the app is, how scanning works, what "pending" means, why a day can be rejected, the 7-day rule,
   privacy (no photos). Language for a parent / an imam, short answers.
4. **About us**: the idea, why (not just a trend), vision, that it is free, charity and open source, and that we are independent of the
   campaign organizers and of any group (important: see trend notes of Dec 2026).
5. **Contact links** (Instagram, TikTok, Facebook) in both apps; in the mosque app a visible "Problem? Contact us" button for the imam.
6. **Wording:** everywhere the UI says «الإمام», use «الإمام أو مدير المبادرة» where it names the role (keep short forms like buttons readable;
   decide per key; en: "imam or program leader", fr: "imam ou responsable de l'initiative").
7. **Language from the device** on first launch (ar/en/fr from `navigator.languages`, else Arabic); the user can still switch.
8. **Country suggested automatically** in the wizards from the device time zone/locale (no IP lookup, no geolocation), always editable.
9. **Rear camera** by default when scanning (check qr-scanner `preferredCamera: 'environment'` in both apps; add a test).
10. **Install prompt**: Android/Chrome `beforeinstallprompt` → our own "Install the app" button; iOS Safari → a short "Share → Add to Home Screen" hint. Show after the first successful step, not on first paint; dismissible.
11. **Trying screens outside the Fajr window**: a demo/test mode the owner can use to see the in-window screens at any time
    (e.g. a dev-only flag or a "demo mosque" that is always in window). Must never weaken the real window rule on real mosques.

## Files to touch
`apps/family/src/**`, `apps/mosque/src/**`, `packages/ui/src/**`, `packages/core/src/i18n/{ar,en,fr}.json`, e2e tests in `apps/*/e2e/`.
Product-rule changes (items 6, 11) → the manager records them in `docs/DECISIONS.md` first.

## Steps
- [x] 1. Manager: confirm with the owner the items to include, the support e-mail question, and item 11's approach; record decisions. (No e-mail: owner 2026-12-14. All 11 items included. Item 11 = practice code in a demo mode, never a real mosque. Recorded as D41 + CONTRACTS «Demo QR».)
- [x] 2. Items 6–9 (texts, language, country, rear camera) + tests.
- [x] 3. Items 1, 5, 10 (camera retry, contact, install) + tests.
- [x] 4. Items 2–4 (tour, Help, About) + screenshots in ar/en/fr.
- [x] 5. Item 11 (demo mode) + test that real mosques keep the window.
- [x] 6. Build, unit, lint, Playwright. ~~deploy; owner checks on his phone~~ → deploy happens when the approved commit is pushed (Vercel); the phone check moved to U-06 (steps 6–9).

## Done when (verifiable)
- [x] All tests pass (`npm run build`, `npm test` 199/199, `npx playwright test` 241 passed / 19 skipped on Chromium + WebKit). `npm run lint`: clean on `apps packages scripts`; the only error is in the untracked `design/` folder (O-02, not this task).
- [x] Arabic screenshots of the tour, Help, About and the camera-retry screen reviewed by the manager (RTL correct): `apps/*/e2e/screenshots/c15-{ar,en,fr}-*.png`. One RTL bug found and fixed (account handles aligned left).
- ~~Owner confirms on his phone: tour shows once, links open, rear camera opens, install button/hint appears.~~ → moved to U-06 (steps 6–9), per the marking rules.

## What changed (2026-12-14)
- **Core** (`packages/core`): `detectLanguage()` — first launch follows `navigator.languages` (ar/en/fr, else Arabic); a saved choice wins.
  `suggestCountry()` + `data/tz-countries.json` (CLDR zone→country, generated by `scripts/gen-tz-countries.mjs`): time zone first,
  then locale region, then fallback; used by both wizards. `encodeDemoQR`/`isDemoQR` (`RAFD1|<step>`, rejected by `parseQR`). Unit tests.
- **UI kit** (`packages/ui`): `CoachMarks` (tour, shown once per device, flag in localStorage in try/catch, Esc/skip), `Faq`, `TextBlock`,
  `ContactLinks` (Instagram, TikTok, Facebook; no e-mail), `InstallCard` + `captureInstallPrompt` (Android button / iOS Share hint,
  dismissible), `CameraHelp` + `askCameraAgain` (retries `getUserMedia` with the rear camera; when blocked, shows the steps and warns not to
  clear site data).
- **Family app**: "?" button → Help screen (8 FAQ for parents, contact, About us, replay tour); tour on the first home screen; install card
  replaces the iOS banner (home only, never on first paint); camera screen uses CameraHelp; a demo code shows a "demo, nothing saved"
  celebration and sends nothing; texts: «الإمام أو مدير المبادرة».
- **Mosque app**: "?" in the top bar → Help sheet (8 FAQ for the imam, demo mode, replay tour, contact, About); visible «مشكلة؟ تواصل معنا»
  row on the home screen; contact links on rejected/suspended screens; tour; install card; ScanSheet uses CameraHelp; **demo mode** (Help or
  `?demo=1`): practice mosque, always open, `RAFD1` code, card scans only show a message, no manual add / print; real mosques unchanged.
- Rear camera: already `preferredCamera: 'environment'` in both scanners; now covered by an e2e test.
- Texts: all in `packages/core/src/i18n` (shared: tour, info, install, camera, demo) and the apps' own `i18n` files (app keys, as before).
- Tests: `apps/family/e2e/c15.spec.ts`, `apps/mosque/e2e/c15.spec.ts`, screenshot specs `c15-shots.spec.ts`; older specs updated
  (helpers seed Arabic + "tour seen" so old flows are unchanged; new texts for the camera button; wizard now preselects Algeria from the zone).

## Owner notes
(اكتب هنا بالعربية أو الإنجليزية: النتائج، المشاكل، الأسئلة.)
- ✅ لا، ليس لدينا بريد للدعم يمكننا الاكتفاء بقنوات التواصل عبر صفحاتناالمذكوره مسبقا
## Manager reply
(2026-12-14) جمعتُ هنا كل ملاحظاتك عن تحسين التطبيق من صندوق الملاحظات ومن C-04 وC-09. لم أبدأ بعد: تنتظر موافقتك.
سؤال قبل البدء: هل عندنا بريد للدعم نضعه في التطبيق، أم نكتفي بحسابات إنستغرام وتيك توك وفيسبوك؟ الحالة: todo.
(2026-12-14) ✅ تمام: لا بريد دعم. صفحة «تواصل معنا» ستعرض روابط إنستغرام وتيك توك وفيسبوك فقط. المهمة جاهزة للبدء في جلسة مستقلة.
(2026-12-14) ✅ انتهت المهمة. ما الجديد في التطبيقين:
- زر «؟» فيه: أسئلة شائعة بإجابات قصيرة، و«من نحن» (مجاني، خيري، مفتوح المصدر، ومستقلون عن منظّمي الحملة وعن أي جهة)، وروابط إنستغرام وتيك توك وفيسبوك.
- جولة تعريف قصيرة تُبرز كل زر بجملة واحدة، تظهر مرة واحدة، ويمكن تخطّيها أو إعادتها من «؟».
- إن رُفضت الكاميرا: زر «اسمح بالكاميرا مرة أخرى» مع خطوات آيفون وأندرويد، دون حذف بيانات الموقع.
- لغة التطبيق والبلد يُختاران تلقائياً من الهاتف أول مرة، ويمكن تغييرهما.
- زر «ثبّت التطبيق» (أندرويد) أو تلميح «مشاركة ← إضافة إلى الشاشة الرئيسية» (آيفون)، بعد أول خطوة ناجحة.
- في تطبيق المسجد: زر ظاهر «مشكلة؟ تواصل معنا»، و**وضع التجربة**: من «؟» ← «جرّب الشاشات» ترى رمزاً تجريبياً في أي وقت، لا يُحتسب أبداً، ولا يغيّر شيئاً في المساجد الحقيقية.
- كلمة «الإمام» صارت «الإمام أو مدير المبادرة» حيث تُذكر الوظيفة.
كل الاختبارات نجحت. تجربتك على الهاتف نقلتُها إلى U-06 (الخطوات 6–9). الحالة: done.

## Follow-up (2026-12-14, owner request in chat, D42 amends D31)
- [x] «أضف طفلًا يدويًا» now shows in the mosque app at any time, so the imam or program leader can register a child without a phone, find a child and print his card outside the Fajr window.
- [x] Marking attendance stays window-only: outside the window the sheet shows no "mark present" / "mark now" button and explains why (`mosque.add.outsideNote`); a found child gets a "card" print button instead. No card scanner and no code outside the window; `staff-mark` still rejects `outside_window`. No server change (child registration never had a window check).
- [x] Texts updated (tour step, FAQ a2/a4) in ar/en/fr. Tests: new `D42` test in `apps/mosque/e2e/mosque.spec.ts`; the "before the window" and tour tests updated. Mosque e2e 86 passed (Chromium + WebKit).

### رد المدير (المتابعة)
تمّ: زر «أضف طفلًا يدويًا» يظهر الآن طوال اليوم. يمكنك تسجيل طفل جديد وطباعة بطاقته، أو البحث عن طفل مسجَّل وطباعة بطاقته، في أي وقت. أما تسجيل الحضور فيبقى وقت الفجر فقط، وتظهر ملاحظة تشرح ذلك.
