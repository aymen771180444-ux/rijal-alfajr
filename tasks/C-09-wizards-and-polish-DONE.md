# C-09: Step-by-step wizards and owner polish (both apps)
Lane: C · Status: done · Plan: v1.4 · Depends on: C-08 · Estimate: 1 session
Agent / model / effort: ui-builder · opus · high

## Goal
Registering a child or a mosque feels effortless and fun: one question per screen, Fajr time proposed automatically, no technical words, plus the owner's polish items.

## Context (self-contained)
- Owner feedback after C-07 (2026-11-29), decisions D35–D38. The apps already use the shared UI kit `packages/ui` (Apple-style, Inter + IBM Plex Sans Arabic,
  sheets, pickers, SVG flags). Keep that look. All text via i18n (ar/en/fr, Arabic first, RTL).
- Family onboarding wizard (D37): one question per screen — 1) first name, 2) father's name, 3) age (big chips 4–15), 4) country (flag picker,
  preselected from the phone locale), 5) done screen with celebration. Progress dots, back button, big "Next" at the bottom, auto-focus the input,
  playful copy and a small friendly illustration/animation per step (SVG/CSS, no photos of children). Language choice is the very first screen.
  "Add child" from the guardian area reuses the same wizard.
- Mosque registration wizard (D35–D37): one step per screen — 1) country (flag picker), 2) province/state (list for every country, D38),
  3) mosque name + city (two fields on the same screen; shown together as «name – city»), 4) type (jami / masjid / musalla as three big cards),
  5) location on the map (pin; "use my location"), 6) Fajr confirmation: "Fajr today at your mosque is HH:mm — is that right?" → "Yes" or
  "Enter the correct time" (wheel picker; the difference is saved as `fajr_offset_min`), using `fajrTimeOn` and `defaultMethodFor(country)` from core
  (built in C-08). Time zone is never asked (D36): take it from the phone (`Intl.DateTimeFormat().resolvedOptions().timeZone`); show it only under
  an "Advanced" row on the review screen. 7) review + submit. No "photo" or "WhatsApp" step in v0.1.
- From C-08: core exports `fajrTimeOn(localDate, cfg)`, `defaultMethodFor(country)`, `fajrOffsetFor(confirmedTime, localDate, cfg)`; the mosque
  `insertMosque` already fills `fajr_mode/fajr_method/fajr_offset_min` via `withDailyFajr()`. The mosque Home screen must show today's Fajr with
  `fajrTimeOn(today, mosque)` (not the stored `fajrTime`).
- Pending screen: pressing "Check again" while still pending opens a friendly dialog: "Your request is being processed; the mosque account will open
  as soon as possible." (D37).
- Regions for every country (D38): generate `packages/core/src/data/regions/<CC>.json` for all ISO countries from Unicode CLDR subdivision names
  (`cldr-json`, Unicode license) with `en`, `ar`, `fr` names where available (fallback en). Generate with a script in `scripts/` (committed), not by hand.
  Store the English name in the database (unchanged); show the localized one.
- Week strip (D38): Saturday → Friday in every language; weekday letters localized (ar: س ح ن ث ر خ ج).
- Language control (D38): fixed order العربية · English · Français in both RTL and LTR (the Arabic segment must not jump sides), each with a small
  letter badge (ع · EN · FR); no flags. Same control in both apps.
- Pocket cards on A4 (D38): in the mosque app, a "Print cards" screen lets the imam select children (today's list / his registered children) and prints
  an A4 sheet: 3 columns × N rows, each card QR `RAFC1|<childId>` (error correction H, ≥ 3 cm) + first name only, light cut marks; `@page { size: A4; margin: 10mm }`.
  The family app's single-card print stays.
- E2E rules (CONTRACTS): Supabase mocked with `page.route`; `E2E_APP=family|mosque npx playwright test`; screenshots ar/en/fr of every wizard step.

## Files to touch
`apps/family/src/**`, `apps/family/e2e/**`, `apps/mosque/src/**`, `apps/mosque/e2e/**`, `packages/ui/**`, `packages/core/src/data/regions/*.json`,
`packages/core/src/i18n/*.json` (shared strings only), `scripts/gen-regions.mjs` (new). No changes to `supabase/` or core logic files.

## Steps
- [x] 1. Language control fixed order + badges; week strip Saturday-first.
- [x] 2. Family onboarding wizard.
- [x] 3. Regions for all countries (script + JSON).
- [x] 4. Mosque registration wizard with Fajr confirmation; pending dialog.
- [x] 5. A4 cards sheet in the mosque app.
- [x] 6. E2E + screenshots for all wizard steps (ar/en/fr).

## Done when (verifiable)
- [x] Each wizard shows exactly one question per screen (mosque name + city together) and can be completed with only taps on a phone-size screen.
- [x] Switching language never moves the Arabic segment; the week strip starts on Saturday.
- [x] A4 print preview shows 3 columns of cards with cut marks.
- [x] `npm run build`, `npm test`, `npm run lint`, `npx prettier --check apps packages`, `npx playwright test` pass.

## Owner notes
(اكتب هنا بالعربية أو الإنجليزية: النتائج، المشاكل، الأسئلة.)
✅ (→ C-15) هل يمكن اختيار لغه التطبيق عبر معرفة لغة الجهاز؟ مع ابقاء اماكنيه تعديل اللغه اذا اراد المستخدم ذلك؟
✅ (→ C-15) وتأكد من ان كاميرا المسح تفتح الكاميرا الخلفية مباشرة وليس الاماميه
✅ قمت بتجريب التطبيقين من ناحية اداء الواجهات ولم اجرب مسح الكود بعد وكل شيء يبدو ممتازا حتى الان 
✅ (→ C-15) هل يمكن تعديل نافذه الوقت حتى نجرب باقي الواجهات التي لا تظهر الا بها ام ستبقيها حتى يتم نشر التطبيق ثم نجربها ونعدل على نافذة الوقت للتجريب
✅ (→ C-15) وهل يمكن اضافه طلب تلقائي من المتصفح قبل او بعد تسجيل الدخول لتثبيت التطبيق على الهاتف 
✅ (→ C-15) واريد ايضا ان تكون صفخاتنا ووسائل التواصل معنا موجوده في التطبيقين
✅ (→ C-15) وللأمام زر يوجهه الى منافذ التواصل معنا اذا واجهته اي مشاكل 
✅ (→ C-15) ونبذه عن التطبيق الفكرة والمطورين والاسباب والرؤيه والحجج والاهداف 
✅ (→ C-10) اضافه تنبيه للأمام في قائمة الحاضرين اليوم ان بعض الحاضرين قد لا يظهروا اذا تم تسجيل الدخول دون اتصال بالانترنت حتى يتصلوا بالانترنت
✅ (→ C-10) عندما يمسح الطفل الكود لاول مره بعد التسجيل يتم الحاقه بحساب المجسد من اول يوم ولكن قاعدة الحاق الطفل بمسجد اخر بعد عدد معين من مسح الكود في مسجد اخر تبقى مثل ماهي

## Manager reply
(The manager answers here, in Arabic, at the next session.)
(2026-11-30) What changed: `packages/ui` Wizard + step art; family onboarding wizard (`Onboarding.tsx`, reused for "Add child"); mosque registration wizard (country → region → name+city → type → map → Fajr check → review, time zone only under Advanced); Fajr "yes" = auto/offset 0, wheel within −30..+60 = offset, else fixed; pending dialog; Home shows `fajrTimeOn(today, mosque)` and «name – city»; `PrintCards.tsx` A4 3×5 sheet (QR level H 35 mm, first name, dashed cut lines); language control fixed order with ع·EN·FR badges; week strip Saturday→Friday; `scripts/gen-regions.mjs` → 200 countries from CLDR 49 (root devDeps `cldr-core`, `cldr-subdivisions-full`).
Deviations accepted by the manager: CLDR has region names almost only in English, so new countries show English names (the 23 hand-made lists keep Arabic); ~49 tiny territories get a free-text box; `ListRow` reports checked state for checkboxes; print list reads `children.guardian_id` and `attendance.child_id` (manager checked dev: column grants and RLS allow it).
Manager checks: build, 122 unit, lint, prettier clean; no `<select>`; Playwright 82 passed / 6 skipped (Chromium-only screenshots); screenshots reviewed (Fajr question, age chips, A4 sheet). Mosque bundle 971 kB raw — split in C-06.

أنجز المساعد C-09 وتحققت بنفسي: كل الاختبارات ناجحة (82 اختبار واجهة و122 اختبار منطق).
الجديد: التسجيل في التطبيقين سؤال واحد في كل شاشة مع رسومات صغيرة؛ وتطبيق المسجد يقترح وقت الفجر ويسأل «هل هذا صحيح؟»؛ والمنطقة الزمنية مخفية تحت «متقدم»؛ ورسالة «طلبك قيد المعالجة»؛ والأسبوع من السبت؛ واللغات بترتيب ثابت؛ وطباعة بطاقات A4 بثلاثة أعمدة (15 بطاقة في الورقة).
ملاحظة: أسماء المحافظات لمعظم الدول بالإنجليزية فقط لأن المصدر المفتوح لا يوفّر العربية؛ والدول العربية الأساسية بقيت بالعربية. جرّبه على http://localhost:5173 و http://localhost:5175. الحالة: review.
(2026-11-30، رداً على ملاحظتيك) ✔ نُقلت إلى C-10: (1) تنبيه للإمام في قائمة اليوم أن بعض الأطفال يظهرون بعد اتصال هواتفهم (D-11)؛ (2) الطفل يُلحق بالمسجد من أول مسح حتى لو كان بلا إنترنت (D-9)، وتبقى قاعدة الانتقال لمسجد آخر بعد 14 يوماً كما هي، وسأطبّقها لأنها لم تكن مبرمجة بعد (D-10).
(2026-12-14) اعتذار: رددت يومها على ملاحظتين فقط ونسيت ست ملاحظات. جمعتها كلها الآن في المهمة الجديدة **C-15** (تنتظر موافقتك):
لغة الجهاز تلقائياً، الكاميرا الخلفية، طريقة لتجربة الشاشات خارج نافذة الفجر، طلب تثبيت التطبيق، روابط التواصل، زر الدعم للإمام، ونبذة عن التطبيق.
كل ملاحظة عليها ✅ ورقم المهمة التي نُقلت إليها. والمهمة نفسها مكتملة ✅. الحالة: done.
