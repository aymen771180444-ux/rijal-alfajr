# C-04: Family app screens
Lane: C · Status: done · Plan: v1.4 · Depends on: C-02 · Estimate: 1 session
Agent / model / effort: ui-builder · sonnet · medium

## Goal
A child (with his guardian) can register, print his pocket card, scan the mosque code and see his streak grow with a celebration.

## Context (self-contained)
- Instant start: anonymous account; no email/phone required. Fields: first name, father's name, age (4–15), country (dropdown).
- Several children per phone. Settings (add child, language, delete data) are tucked behind a guardian gear icon, not on the child screen.
- Child home: big fire icon with the current streak number, "longest" and "total" smaller, one big Scan button. Pictures before words.
- Scan: camera via qr-scanner, parse `RAF1|...`. If several children on the phone → "who came today?" with checkboxes.
  Save locally as pending (Dexie) and celebrate at once: confetti + `navigator.vibrate` where supported (not on iOS — that is fine).
  Pending days show a small cloud icon until synced.
- Second scan the same day: friendly "already counted today" — no error.
- Streak broken: comfort message and "beat your record" — never shame.
- Pocket card: printable page, QR `RAFC1|childId` (level H, ≥ 3 cm) and the first name only.
- Camera denied: a clear screen explaining how to allow it on iPhone and Android.
- iOS not installed: banner explaining "Add to Home Screen" so progress is not lost.
- No photos, no sharing, no sound. All text via i18n keys (ar/en/fr), RTL first.

## Files to touch
`apps/family/src/**`, `apps/family/e2e/**`, new keys in `packages/core/src/i18n/*.json`.

## Steps
- [x] 1. Onboarding + add child.
- [x] 2. Child home with streak from `computeStreak`.
- [x] 3. Scanner + sibling chooser + celebration + pending storage.
- [x] 4. Pocket card print view.
- [x] 5. Camera-denied and iOS-install helpers.
- [x] 6. Playwright: full flow with a fake camera feed; screenshots in ar/en/fr.

## Done when (verifiable)
- [x] Playwright flow passes on Chromium and WebKit (manager re-run: 28/28 family, 50/50 both apps).
- [x] Screenshots show correct RTL in Arabic (`apps/family/e2e/screenshots/`; manager checked).
- [x] Scanning works with no network (pending shown) — e2e with `setOffline(true)`.

## Owner notes
الم نتفق ان يكون الخط مثل خطوط الايفون الرائعه ويكون التصميم مثل تصميمات شركة ابل المميزه والراقيه ولماذا قائمة الاعلام مجرد اسماء الدول وليس صور الاعلام لكل منها والقوائم المنسدله جودتها رديئه 
وكيف استطيع اختبار الستريك بنفسي؟
قمت بأضافه ام سي بي لك من MCP market ونزلت المهارة وهي الان على هذا المسار في جهازي 
"C:\Users\DELL\OneDrive\Downloads\mobile-ios-design-1.0.0.tar.gz"
يمكنك قرأتها الاستعانه بها في التصميم اذا كانت هذه المهاره جيده وستساعدنا في الوصول الى التصميم المطلوب
او يمكنك الاستعانه بهذه المهارة على الرابط التالي
git clone https://github.com/dickwu/apple-design-skill.git ~/.claude/skills/apple-design


## Manager reply
(2026-11-29) What changed: `apps/family/src/{App.tsx,styles.css,i18n/*,lib/*,components/*}`, `apps/family/e2e/{helpers,family.spec,screenshots.spec}.ts`.
Manager fixes: Arabic plural forms for the streak text (i18next `_zero/_one/_two/_few/_many/_other`: «يوم واحد / يومان / 3 أيام / 11 يوماً / 100 يوم»), en/fr singular; Prettier on all files.
Agent notes: a local `useTranslation` (useSyncExternalStore) replaces react-i18next's hook to fix a WebKit race; two i18next copies in node_modules (dedupe in C-06);
primary mosque = mosque of the first scan; "delete local data" signs out locally (server rows stay under the old anonymous account); attendance sync and the 7-day rule are C-06.
✅ هل يمكن ان نجعل التطبيق يتعرف على البلد مباشرة من الاي بي او الكوكيز بحيث يظهر البلد نلقائيا وفي نفس الوقت يمكن تعديله اذا اخطاء التطبيق القراءة؟
✅ بالنسبه للخط حتى انا افضل الاول كثيرا 
✅ واريد ان تكون النار اجمل ليس النار فقط بل جميع الرسوميات "هل تعرف تصميم تطبيق دولينغو الخاص باللغات"


أنجز المساعد تطبيق العائلة، وتحققت بنفسي: البناء سليم، وlint نظيف، و28 اختباراً من 28 ناجحة، ومع تطبيق المسجد 50 من 50.
رأيت الصور بالعربية: الشعلة الكبيرة 🔥 والرقم بداخلها، وزر «امسح» كبير في الأسفل، والأيام بانتظار التأكيد عليها سحابة صغيرة، والاتجاه صحيح من اليمين لليسار.
أصلحت بنفسي خطأً لغوياً: كان التطبيق يكتب «1 أيام متتالية»، وصار يكتب العدد بصيغته الصحيحة: يوم واحد، يومان، 3 أيام، 11 يوماً، 100 يوم.
الأيام تبقى «بانتظار التأكيد» على الهاتف حتى نبني الإرسال إلى الخادم في C-06، وبعدها تجرّبه على هاتفك. الحالة: review.
(2026-11-29، رداً على ملاحظاتك) معك حق في كل نقطة، وهذا ما وجدته:
- الخط: كتبنا في الكود «خط النظام»، فيظهر خط آيفون الحقيقي على أجهزة أبل فقط. أما على ويندوز وأندرويد فيستبدله النظام بخط عريض لا يشبهه، وهذا ما رأيته أنت.
  الحل: نُبقي خط أبل على أجهزة أبل، ونضمّن في التطبيق خطين مجانيين شبيهين به لبقية الأجهزة: Inter للإنجليزية، وخط عربي تختاره أنت.
- القوائم المنسدلة: هي قوائم المتصفح الافتراضية. سنستبدلها بقوائم تنزلق من أسفل الشاشة مثل آيفون، وفي قائمة الدول علم بجانب كل دولة.
- مهارة التصميم التي أرسلتها: قرأتها. هي لبناء تطبيقات آيفون بلغة SwiftUI، وتطبيقنا تطبيق ويب، فلا يصلح كودها لنا. لكني أخذت منها مقاسات خطوط أبل ومسافاتها، وكتبتها في المهمة الجديدة.
  ولم أنزّل المستودع الثاني من GitHub: تثبيت مهارة غير معروفة يغيّر طريقة عملي. وعندنا مهارة تصميم مثبتة أصلاً تدعم أسلوب آيفون في الويب.
- سجّلت ذلك في القرار D34، وكتبت مهمة جديدة C-07 لتصميم التطبيقين بجودة أبل، وتنتظر موافقتك.
- كيف تختبر المواظبة بنفسك: بعد C-06 سيكون للتطبيقين رابطان حقيقيان. تفتح تطبيق المسجد على هاتف وتجعل وقت الفجر قريباً من وقت التجربة، ثم تمسح الرمز بتطبيق العائلة من هاتف آخر.
  ولكي لا تنتظر أياماً، أستطيع إضافة أيام حضور سابقة لطفل تجريبي في قاعدة بيانات التجربة، فترى السلسلة تكبر أو تنقطع.
الحالة: review (بانتظار C-07).
(2026-12-14) أغلقت المهمة ✅: الخط والرسومات عولجت في C-07، والإرسال إلى الخادم في C-06، والروابط تعمل عندك.
بقي سؤال واحد لم أنفّذه: **معرفة البلد تلقائياً** مع إمكانية تعديله. نقلته إلى المهمة الجديدة C-15. الحالة: done.
