# O-02: Design the pocket card and the mosque poster in Canva
Lane: O · Status: done · Plan: v1.4 · Depends on: none · Estimate: 1 hour

## Goal
تصميمان بسيطان يستخدمهما التطبيق والأئمة.

## Context (self-contained)
- الألوان: من أزرق ليلي داكن إلى ذهبي فجري. الشعار: مئذنة فوقها شمس تشرق بخطوط بسيطة.
- بطاقة الجيب: ورقة صغيرة (مثلاً 6×4 سم)، فيها مربع فارغ للرمز (3 سم على الأقل) ومكان للاسم الأول فقط، وعبارة «رجال الفجر». التطبيق سيضع الرمز والاسم تلقائياً؛ أنت تصمم الإطار فقط.
- ملصق المسجد: ورقة A4 فيها مكان لرمز QR يفتح التطبيق، وجملة «سجّل حضورك للفجر»، وسطر «تطبيق مجاني».
- لا صور أطفال.

## Steps
- [x] 1. ~~canva.com (مجاني) ← تصميم مخصص بالمقاسين.~~ استُبدل: الرسم من Gemini عبر جسر Antigravity، والتركيب بالمقاس الدقيق بـ HTML + Playwright (`design/src/`).
- [x] 2. صدّر كل تصميم PNG وPDF.
- [x] 3. ارفع الملفات إلى مجلد `design/` في المستودع أو أرسلها في جلسة Claude Code.

## Done when (verifiable)
- [x] ملفا التصميم موجودان، والمسار مكتوب في Owner notes.

## Owner notes
- ✅ اكتب لي البرومبت لكل طلب وانا اقوم بأنشائها
- ✅ هل يمكن ربطك مع اشتراكي الشهري ب خطه جيمناي لكي تستطيع انشاء الصور ؟ او ربطك مثلا ب API من google AI studio?وتقوم بالعمل تلقائيا 
- ✅ هل تفضل انشاء الصور عبر جيمناي او عبر canva?
- ✅ (2026-12-14) جلسة مخصصة لـ O-02 بعد ربط Claude Code مع Antigravity.
- **المسارات (كتبها المدير):** `design/pocket-card.png` · `design/pocket-card.pdf` · `design/mosque-poster-A4.png` · `design/mosque-poster-A4.pdf` · الشعار: `design/art/logo.png` و`design/art/logo-light.png`
- 
## Manager reply
(2026-12-14, الجلسة الثانية) **تمّت المهمة بالجسر مع Antigravity، ولم تحتج أن تفعل شيئاً بيدك.**
- **كيف:** طلبتُ من Gemini (عبر Antigravity) رسم الشعار وخلفية الملصق **بلا حروف**. ثم كتبتُ النص العربي بخط التطبيق نفسه (IBM Plex Sans Arabic)، وصدّرتُ الملفات بالمقاس الدقيق للطباعة (300 نقطة في البوصة).
- **بطاقة الجيب** 6×4 سم: مربع أبيض 3.2 سم للرمز، وخط للاسم، وعبارة «رجال الفجر» مع الشعار. هذا إطار فقط، والتطبيق يضع الرمز والاسم.
- **ملصق المسجد** A4: «سجّل حضورك للفجر»، و«تطبيق مجاني»، ورمز QR **حقيقي** يفتح تطبيق العائلة `rijal-alfajr-two.vercel.app`. جرّبتُ قراءته آلياً فنجح.
- **الشعار:** نسختان شفافتان، داكنة للخلفيات الفاتحة وفاتحة للخلفيات الداكنة.
- **تنبيهان:** (1) إذا تغيّر رابط التطبيق لاحقاً (نطاق خاص مثلاً) يجب إعادة توليد الملصق: أطلب ذلك مني بجملة واحدة. (2) خلفية الملصق دقّتها متوسطة؛ تكفي للطباعة المنزلية، وللطباعة الكبيرة أطلب نسخة أدق.
- **المطلوب منك:** افتح الصورتين. إن أعجبتاك اطبع ملصقاً وعلّقه، وإن أردت تغيير لون أو جملة فاكتب ملاحظتك هنا.

(2026-12-14) أجوبة أسئلتك:
- **ربطي باشتراك Gemini:** لا يمكن. الاشتراك الشهري (Gemini Advanced) للاستعمال في موقعهم وتطبيقهم فقط، ولا يعطيني صلاحية.
  أما **مفتاح API من Google AI Studio** فيمكن، لكنه حساب منفصل وقد يُحسب عليه مال، ويحتاج حفظ المفتاح في ملف `.env` على جهازك. لا أنصح به الآن.
- **Gemini أم Canva؟** الاثنان معاً، ولكل واحد عمله:
  - **Gemini** للرسم: الشعار والرسومات (المئذنة والشمس). لكنه يخطئ في كتابة الحروف العربية، فلا نطلب منه نصاً.
  - **Canva** للتركيب: المقاس الصحيح، والنص العربي، ومكان رمز QR. وعندي اتصال بـ Canva، فأستطيع لاحقاً أن أركّب التصميم بنفسي إن أردت.
- ملاحظة: **بطاقات الأطفال** يطبعها تطبيق المسجد الآن تلقائياً (ورقة A4 فيها 15 بطاقة). فالمطلوب هنا: الشعار، وإطار جميل للبطاقة، وملصق المسجد.

**البرومبتات** (انسخها كما هي إلى Gemini، فهي بالإنجليزية لأن نتائجها أدق):

1. الشعار:
```
Flat minimal logo icon: a simple mosque minaret silhouette with a sun rising behind it, thin clean lines, colors deep night blue (#0B1D3A) to warm dawn gold (#F2B544), centered on a plain white background, no text, no letters, no people, vector style, square 1:1.
```
2. خلفية بطاقة الجيب (إطار فقط):
```
Decorative card background, landscape 3:2, soft gradient from deep night blue at the top to dawn gold at the bottom, a thin geometric Islamic pattern border, a small minaret-and-rising-sun icon in one corner, a large empty white rounded square on the right side for a QR code, empty space on the left for a name, no text, no letters, no people, flat vector style.
```
3. ملصق المسجد A4:
```
Portrait A4 poster background, calm dawn sky gradient from night blue to gold, a mosque silhouette with a minaret at the bottom, a large empty white rounded square in the center for a QR code, empty space at the top for a title and at the bottom for one line of text, no text, no letters, no people, flat vector illustration.
```
بعدها في Canva: ضع الصورة، واكتب «رجال الفجر» و«سجّل حضورك للفجر» و«تطبيق مجاني»، وأرسل لي الملفات أو ضعها في مجلد درايف «03 الشعار والهوية». الحالة: todo.
