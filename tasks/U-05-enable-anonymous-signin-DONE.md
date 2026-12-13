# U-05: Enable anonymous sign-ins in Supabase
Lane: U · Status: done · Plan: v1.4 · Depends on: U-01 · Estimate: 3 min

## Goal
تفعيل «الدخول المجهول» في مشروع Supabase، حتى يُنشأ حساب الطفل فوراً بلا بريد ولا كلمة مرور.

## Context (self-contained)
- التطبيق ينشئ حساب الطفل فوراً بلا بريد ولا كلمة مرور، وربط Google أو البريد اختياري لاحقاً. يسمّي Supabase هذا «Anonymous sign-ins».
- هذا الخيار مغلق الآن في مشروع `rijal-alfajr-dev`، فلا يستطيع أي تطبيق الدخول، وتتوقف اختبارات الخادم الأخيرة.
- المساعد لا يملك صلاحية تغيير هذا الإعداد، فهو إعداد في حسابك.
- انتبه: غيّر الإعداد في مشروع `rijal-alfajr-dev` فقط، وليس في «aymen Project».
- لا تكتب أي مفتاح أو كلمة مرور في هذا الملف.

## Steps
- [x] 1. افتح https://supabase.com/dashboard/project/dsnjvvddxfoytzvjrjpc
- [x] 2. من القائمة الجانبية: Authentication ← Sign In / Providers.
- [x] 3. فعّل الخيار «Allow anonymous sign-ins»، ثم اضغط Save.
- [x] 4. ~~اختياري:~~ (skipped: Pro plan only, owner checked) إن ظهر لك خيار «Leaked password protection» في Authentication ← Passwords وكان متاحاً في خطتك المجانية، ففعّله أيضاً. إن لم يكن متاحاً فاتركه.
- [x] 5. اكتب «تم» في Owner notes، أو أخبر المدير في المحادثة.

## Done when (verifiable)
- [x] المدير يتحقق أن الرابط `/auth/v1/settings` في مشروع dev يُظهر أن الدخول المجهول مفعّل، ثم تنجح اختبارات `submit-scans` و`staff-mark`.

## Owner notes
✅ هل هو هذا الخيار الذي اردت تفعيله ؟
Prevent use of leaked passwords
بالنسبه لهذا الخيار فقد رد الموقع بأنه متوفر لخطه البرو فقط

## Manager reply
(2026-11-29) تحققت بنفسي: الدخول المجهول مفعّل في مشروع dev، والتطبيق صار يستطيع إنشاء حساب فوراً. شكراً. الحالة: done.
