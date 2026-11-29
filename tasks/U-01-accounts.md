# U-01: Create GitHub, Supabase and Vercel accounts
Lane: U · Status: done · Plan: v1.4 · Depends on: none · Estimate: 30 min

## Goal
ثلاثة حسابات مجانية جاهزة يحتاجها Claude Code لبناء التطبيق ونشره.

## Context (self-contained)
- GitHub: مكان حفظ كود المشروع (مفتوح المصدر). Supabase: قاعدة البيانات والحسابات. Vercel: نشر التطبيقين على رابطين.
- كلها مجانية في البداية. استخدم بريداً واحداً للمشروع (يفضّل بريد جديد خاص بـ«رجال الفجر»).
- لا تكتب أي كلمة مرور أو مفتاح سري في هذا الملف أو في المحادثة.

## Steps
- [ ] 1. أنشئ بريداً للمشروع (اختياري لكنه أنظف).
- [ ] 2. github.com ← Sign up. ثم أنشئ مستودعاً عاماً اسمه `rijal-alfajr` بلا ملفات.
- [ ] 3. supabase.com ← Start your project ← سجّل بحساب GitHub ← New project، الاسم `rijal-alfajr-dev`، اختر أقرب منطقة (مثلاً Frankfurt). احفظ كلمة مرور قاعدة البيانات في مكان آمن عندك.
- [ ] 4. vercel.com ← Sign up بحساب GitHub (خطة Hobby المجانية).
- [ ] 5. في Claude Code سيطلب منك المدير لاحقاً نسخ «Project URL» و«anon key» من Supabase إلى ملف `.env` على جهازك فقط.

## Done when (verifiable)
- [ ] رابط المستودع مكتوب في Owner notes.
- [ ] مشروع Supabase يظهر بحالة Active.
- [ ] حساب Vercel مربوط بـ GitHub.

## Owner notes
هذاالبريد المخصص للمشروع "لقد قمت بحذف البريد من هنا بحسب توصياتك" 
وهذا رابط المستودع الذي فتحته وجعلته عام على GITHUB "https://github.com/aymen771180444-ux/rijal-alfajr.git"
وقمت بعمل الخطوه الثالثه كما طلبت ببدأ مشروع اسمه rijal-alfajr-dev وهذا الرابط "https://supabase.com/dashboard/project/dsnjvvddxfoytzvjrjpc"
للعلم ان جيت هب وسوبابيس وفيرسل مربوطون بكلاود على حسابي 
تم تنفيذ جميع المهام وحفظ كلمة سر قاعدة البيانات لدي
## Manager reply
(2026-11-29) أحسنت يا أيمن، تحققت بنفسي:
- ✅ GitHub: المستودع `aymen771180444-ux/rijal-alfajr` موجود، عام، وفارغ، وهذا هو المطلوب.
- ✅ Supabase: المشروع `rijal-alfajr-dev` حالته Active (المعرّف `dsnjvvddxfoytzvjrjpc`). سأستعمل هذا المشروع وحده، ولن ألمس مشروعك الآخر «aymen Project».
- ✅ Vercel: الحساب موجود. لم أستطع التأكد من ربطه بـ GitHub من جهتي، لكننا لن نحتاج الربط قبل النشر في C-06، وسنتحقق منه هناك.
- ملاحظة: منطقة Supabase هي سيول (ap-northeast-2) وليست فرانكفورت. هذا لا يضر في مرحلة التجربة.
- تنبيه: هذا الملف سيُرفع إلى المستودع العام، فسيظهر بريد المشروع للجميع. إن كنت لا تريد ذلك فاحذف سطر البريد قبل الرفع.
- (تحديث) حذفتَ البريد من الملف، وتأكدت أنه غير موجود في الكود المرفوع ولا في سجل git.
الحالة: done.
