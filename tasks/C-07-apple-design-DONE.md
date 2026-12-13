# C-07: Apple-quality design pass for both apps
Lane: C · Status: done · Plan: v1.4 · Depends on: C-04, C-05 · Estimate: 1 session
Agent / model / effort: ui-builder · opus · high

## Goal
Both PWAs look and feel like a polished Apple app on every device (iPhone, Android, Windows), with iPhone-like fonts and iOS-style pickers instead of the browser's default dropdowns.

## Context (self-contained)
- Owner feedback on C-04 (2026-11-29): the font must look like the iPhone font; the design must feel like Apple's; the country list must show
  flags, not just names; the dropdowns look cheap. On Windows/Android the old `-apple-system` stack falls back to Segoe UI / Roboto (heavy, not Apple-like).
- Fonts (D34): keep the real Apple fonts on Apple devices, bundle look-alikes for everyone else, self-hosted (no CDN; the PWA works offline):
  `font-family: -apple-system, BlinkMacSystemFont, "Inter", "<ARABIC FONT>", system-ui, sans-serif;`
  Inter covers Latin; the Arabic font covers Arabic (Inter has no Arabic glyphs, so the browser falls through to it).
  `<ARABIC FONT>` = IBM Plex Sans Arabic unless the owner picks another in his notes. Weights 400, 500, 600, 700 only (no 800/900).
  Packages (installed by the manager): `@fontsource-variable/inter`, `@fontsource/ibm-plex-sans-arabic`, imported once in the shared UI package.
- Type scale (Apple HIG, px): Large Title 34/41 bold · Title 1 28/34 · Title 2 22/28 · Title 3 20/25 · Headline 17/22 semibold · Body 17/22 ·
  Callout 16/21 · Subheadline 15/20 · Footnote 13/18 · Caption 12/16. Margins 16 px (20 on wide), rows ≥ 44 px, buttons ≥ 50 px, corner radius 12–20.
- Look: keep the night-blue `#0b1d3a` → dawn-gold `#f2c14e` palette; iOS "inset grouped" lists (like iPhone Settings) for forms and settings;
  translucent cards (backdrop-filter blur) with hairline borders; filled gold primary button, tinted secondary, plain text buttons; SF-Symbols-like
  line icons (`lucide-react`, installed by the manager) instead of emoji in UI chrome (emoji may stay for celebration only).
- New shared package `packages/ui` (`@rijal/ui`, main `src/index.ts`) used by both apps:
  tokens.css (colors, type scale, spacing, radius, motion), fonts import, and components:
  `Sheet` (bottom sheet: grabber, dimmed blurred backdrop, slide-up 300 ms, swipe/tap-outside/Esc to close, focus trap, safe-area padding),
  `PickerList` (rows with checkmark, optional search field, RTL),
  `CountryPicker` (flag + localized name via `Intl.DisplayNames`, search that matches Arabic with `normalizeName` from `@rijal/core`; flags from
  `country-flag-icons/react/3x2`, installed by the manager — SVG, works on Windows where emoji flags do not),
  `AgePicker` (big number chips 4–15, kid-friendly), `SegmentedControl` (language: العربية · English · Français), `ListGroup`/`ListRow`,
  `Button`, `NavBar` (large title), `TimeZonePicker` (searchable list), `TimePicker` (HH:mm, iOS-style).
- Replace every native `<select>` in both apps: language, age, country, region, mosque type, time zone. Keep or update `data-testid`s
  (`lang-switch` may become the segmented control; update `e2e/smoke.spec.ts` in both apps accordingly).
- Respect `prefers-reduced-motion`. Accessibility: buttons/rows have labels; sheets use `role="dialog"` + `aria-modal`.
- No children's photos, no sharing, no sound. All text via i18n (app keys in `apps/<app>/src/i18n/*.json`, shared keys in `packages/core/src/i18n/*.json`).
- E2E rules (CONTRACTS): Supabase mocked with `page.route`; `E2E_APP=family|mosque npx playwright test`.

## Files to touch
`packages/ui/**` (new), `apps/family/src/**`, `apps/family/e2e/**`, `apps/mosque/src/**`, `apps/mosque/e2e/**`,
new shared i18n keys in `packages/core/src/i18n/*.json` (only if a string is used by both apps).

## Steps
- [x] 1. `packages/ui`: fonts, tokens, components above, with a small Vitest/jsdom or Playwright check for Sheet + CountryPicker search.
- [x] 2. Family app: restyle every screen with the UI kit; replace selects; flags in the country picker.
- [x] 3. Mosque app: same; region, type, time zone and Fajr time pickers.
- [x] 4. E2E updated for the new pickers; screenshots ar/en/fr of: onboarding form, country sheet (with flags), child home, mosque registration, code screen.

## Done when (verifiable)
- [x] No native `<select>` left in either app (grep).
- [x] Screenshots taken in Chromium on Windows show Inter + the Arabic font (not Segoe UI), flags in the country sheet, correct RTL.
- [x] `npm run build`, `npm test`, `npm run lint`, and `npx playwright test` (both apps, Chromium + WebKit) pass.

## Owner notes
عند التحويل من العربيه الى اللغتين الاخريين او العكس هناك انتقال غير سلس حيث يقفز خيار العربيه بين الطرفين والافضل ان يكون ثابتا ولا يتغير بتغير اختيار المستخدم ويوجد علم صغير بجانب كل لغه يدل عليها وافضل لو كان لكل ادخال لديه واجهه خاصه ويتم الانتقال الى الاخرى بعد كل ادخال لانه تطبيق اطفال وقد يتشتت وينسى ادخال معلومات بالاسفل , اعتقد لو تصمم على اساس ادخال واحد لكل واجهه فهو افضل مثل واجهه لادخال الاسم وواجهه لادخال الدوله وواجهه لادخال العمر وهكذا وفيهن بعض المرح وجذابات للطفل
وايضا الاسبوع بالنسبه للمسلمين يبدأ من السبت وينتهي الجمعه وليس مثل التقويم الغربي يبدأ من الاثنين هذه ملاحظه مهمه يجب ان تعدلها
بالنسبه لطباعه البطائق يمكن تقسيم الورقه لثلاثه اعمده وعدة صفوف  في تطبيق الامام ليطبع ورقه واحده ثم يقصقصها لعده اطفال والمقاس المعياري هو اي فور 
بالنسبه لتطبيق المسجد 
عدة واجهات عند التسجيل معلومه واحده عند كل واجهه
الدوله اولا ثم المحافظه او الولايه من دروب داون لكل دوله بحيث ان كل دوله توفر مثل هذه البيانات بكل سهوله على النت وبالنسبه للمدينه فيتم كتابة اسمها الى جانب الجامع ويتم ارشاد المستخدم الى ذلك او مربع لكلا من الاسم والمدينه ومن ثم يتم جمعهما تلقائيا بعد فتح الحساب
وبالنسبه لوقت الفجر فنحن اتفقنا ان التطبيق سيحدد وقت صلاة الفجر في تاريخ الاشتراك من البيانات المتوفره لديه من قبل وبعد تحديد موقع الشخص او دولته او منطقته الزمنيه وللتأكد يظهر مربع حوار يسأل هل وقت صلاة الفجر هو كذا واذا كان صحيح يضغط موافق واذا كان خاطئ يضغط ادخال الوقت الصحيح والمنطقه الزمنيه تكون تلقائيه ولكن متاح خيار تغييرها لا اريد ان اجعل التسجيل معقد فنحن نتعامل مع اناس ليسو من الاشخاص الغارقين في التكنولوجيا 
وبالنسبه للمنطقه الزمنيه فهي معقده جدا بالنسبه لهم ولا داعي ان ندخلهم في التعقيدات ونكتفي بتحديدها من وقت الهاتف او الدوله والمحافظه المحدده او الموفع
وعند ضغط زر تحقق مرة اخرى ولم تتم الموافقه بعد يظهر مربع حوار يخبر المستخدم انه جاري معالجه طلبك وسيتم فتح حساب للمسجد في اقرب وقت
عند الموافقه على المسجد يصل الى الامام اشعار يخبره بذلك 
في تطبيق الاطفال اجعل الايقونات والموز اكبر قليلا لتكون جذابة لهم يعني لو تستخدم معايير ابل لتصميم تطبيقات الاطفال سيكون ذلك جيدا بأعتقادي

## Manager reply
(The manager answers here, in Arabic, at the next session.)
(2026-11-29) What changed: new `packages/ui` (fonts.css, tokens.css, Sheet, Button, List, NavBar, SegmentedControl, PickerList, PickerField, CountryPicker + 63-country list with SVG flags, AgePicker, TimePicker, TimeZonePicker); both apps restyled on it; workbox precaches the 5 woff2 fonts; shared `ui.*` i18n keys; e2e updated (+ font check via DevTools: Arabic = IBM Plex Sans Arabic, Latin = Inter, never Segoe/Arial). Manager added `@rijal/core` to `packages/ui` dependencies.
Manager checks: no `<select>` left (grep 0); build, 77 unit, lint, prettier clean; Playwright 62/62 (both apps, Chromium + WebKit); screenshots reviewed. Bundles grew (family 763 kB / mosque 908 kB raw) — split in C-06.

أنجز المساعد إعادة التصميم في التطبيقين، وتحققت بنفسي: لا توجد أي قائمة منسدلة من نوع المتصفح، و62 اختباراً من 62 ناجحة، وفحص آلي يتأكد أن الخط العربي هو IBM Plex Sans Arabic والإنجليزي Inter حتى على ويندوز.
الجديد: قوائم تنزلق من الأسفل مثل آيفون، والدول بأعلامها مع بحث، والعمر بأزرار أرقام كبيرة، ومفتاح اللغة بثلاثة أجزاء، ووقت الفجر بعجلات مثل ساعة آيفون، وأيقونات خطّية أنيقة بدل الرموز التعبيرية.
جرّبه بنفسك الآن: تطبيق العائلة على http://localhost:5173 وتطبيق المسجد على http://localhost:5175. الحالة: review.
(2026-11-29، رداً على ملاحظاتك) وافقت على مسجدك «مسجد النور يريم»، فصار له رمز سري وأنت إمامه. ادخل تطبيق المسجد واضغط «تحقق مرة أخرى».
للتدريب، هكذا توافق على أي مسجد بنفسك: افتح https://supabase.com/dashboard/project/dsnjvvddxfoytzvjrjpc ← Table Editor ← جدول mosques ← اضغط مرتين على خانة status في صف المسجد ← اختر approved ← Save. والرمز السري يُنشأ تلقائياً.
ملاحظاتك كلها واضحة ومفيدة، وقسّمتها إلى مهمتين:
- C-08 (المنطق والخادم): وقت الفجر يُحسب تلقائياً كل يوم من موقع المسجد، فلا يحتاج الإمام إلى تغييره مع الفصول (D35).
- C-09 (الواجهات): التسجيل خطوة بخطوة، سؤال واحد في كل شاشة (D37)؛ واختيار الدولة ثم المحافظة لكل دول العالم؛ والاسم والمدينة في شاشة واحدة؛ ووقت الفجر يُقترح ويُسأل «هل هو صحيح؟»؛ والمنطقة الزمنية تلقائية ومخفية (D36)؛ ورسالة «طلبك قيد المعالجة»؛ والأسبوع من السبت إلى الجمعة؛ واللغات بترتيب ثابت مع شارة «ع · EN · FR»؛ وطباعة البطاقات على ورقة A4 بثلاثة أعمدة للقص (D38).
تصميم C-07 نفسه انتهى وتحقّقت منه، وما بعده في C-08 وC-09. الحالة: done.
