# U-06: Test the live demo on a real iPhone and a real Android phone
Lane: U · Status: todo · Plan: v1.4 · Depends on: C-06 · Estimate: 30 min

## Goal
Confirm the v0.1.0 demo works when installed on real phones (last "Done when" item of C-06).

## Context (self-contained)
Live links (Vercel, dev Supabase):
- Family app (child's phone): https://rijal-alfajr-two.vercel.app
- Mosque app (imam's phone): https://rijal-alfajr-pkcm.vercel.app

## Steps
- [ ] 1. على هاتف الإمام: افتح رابط تطبيق المسجد في المتصفح، وأضفه إلى الشاشة الرئيسية (آيفون: زر المشاركة ← «إضافة إلى الشاشة الرئيسية»؛ أندرويد: القائمة ⋮ ← «تثبيت التطبيق»).
- [ ] 2. على هاتف آخر: افتح رابط تطبيق العائلة، ثبّته بنفس الطريقة، وسجّل طفلاً تجريبياً.
- [ ] 3. في وقت نافذة الفجر (ساعة قبل الفجر إلى ساعة بعده): امسح رمز المسجد بهاتف الطفل، وتأكد أن اليوم يُحسب.
- [ ] 4. جرّب مرة مع إطفاء الإنترنت في هاتف الطفل، ثم شغّله وتأكد أن اليوم صار «مؤكَّداً».
- [ ] 5. اطبع بطاقة من تطبيق المسجد وجرّب مسحها.
- [ ] 6. (من C-15، بعد نشر التحديث) جولة التعريف: تظهر أول مرة فقط، وزر «تخطَّ» يعمل، وتعود من «؟» ← «أعد جولة التعريف».
- [ ] 7. (C-15) من «؟»: افتح روابط إنستغرام وتيك توك وفيسبوك، وفي تطبيق المسجد زر «مشكلة؟ تواصل معنا».
- [ ] 8. (C-15) عند المسح تفتح الكاميرا الخلفية. ارفض الكاميرا مرة، ثم اضغط «اسمح بالكاميرا مرة أخرى».
- [ ] 9. (C-15) زر «ثبّت التطبيق» على أندرويد، أو تلميح «مشاركة ← إضافة إلى الشاشة الرئيسية» على آيفون. وجرّب «وضع التجربة» في تطبيق المسجد خارج وقت الفجر وامسح رمزه بهاتف الطفل (يظهر احتفال «تجربة فقط» ولا يُحتسب شيء).

## Done when (verifiable)
- [ ] It works on one iPhone and one Android phone (write the phone models below).

## Owner notes
(اكتب هنا: نوع الهاتفين، وما نجح وما لم ينجح، وصورة شاشة لأي خطأ.)

## Manager reply
(The manager answers here, in Arabic, at the next session.)
