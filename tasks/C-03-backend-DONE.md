# C-03: Supabase schema, RLS, Edge Functions
Lane: C · Status: done · Plan: v1.4 · Depends on: C-01, U-01 · Estimate: 1 session
Agent / model / effort: backend · opus · high

## Goal
A secure dev database and three server functions the demo needs.

## Context (self-contained)
Tables: `guardians`, `children (id, first_name, father_name, age, country, primary_mosque_id, guardian_id)`,
`mosques (id, name, city, country, region, type, lat, lng, time_zone, fajr_time, status)`, `mosque_staff (mosque_id, user_id, role imam|assistant)`,
`mosque_secrets (mosque_id, secret)`, `attendance (id, child_id, mosque_id, date, source, scanned_at, totp_step, recorded_by, status)` with unique (child_id, date).
Auth: Supabase anonymous sign-in (linking Google/email later and optional). Max 4 assistants per mosque.
Privacy: guardians see only their children; staff see first name, father's name, age and streak of children who attended their mosque;
guardian contact never visible to staff; `mosque_secrets` readable by that mosque's staff only, never by guardians.
Functions: `time` (returns server UTC ms), `submit-scans` (batch of child scans → per-row confirmed/rejected using the shared TOTP check
and the 7-day rule), `staff-mark` (card scan or manual add by staff, same day only, recorded_by = staff id).
For the demo, mosques can be set to `approved` by a seed script; the admin approval flow comes later.

## Files to touch
`supabase/migrations/*`, `supabase/functions/{time,submit-scans,staff-mark}/*`, `supabase/seed.sql`, `supabase/tests/*`.

## Steps
- [x] 1. Migrations with RLS deny-by-default and policies above.
- [x] 2. SQL tests: a guardian cannot read another guardian's child; a guardian cannot read any secret; staff of mosque A cannot read mosque B.
- [x] 3. Edge Functions importing logic from `packages/core` (no duplicated TOTP code).
- [x] 4. Seed: one approved demo mosque (Africa/Algiers) with one imam user.
- [x] 5. Apply to the dev project; put the URL and anon key names in `.env.example` (values only in the owner's `.env`).

## Done when (verifiable)
- [x] All SQL policy tests pass (74/74 by the backend agent; manager re-checked key rules on dev).
- [x] `submit-scans` confirms a valid code, rejects a forged one, and is idempotent for a repeated scan.
- [x] D31: `staff-mark` rejects card scans and manual adds outside the Fajr window (`outside_window`, 422); tested on dev.
- [x] Supabase advisors show no security warnings, except the two accepted in D30 (anonymous sign-ins by design; leaked-password toggle in the dashboard).

## Owner notes
لقد قمت بتفعيل الدخول المجهول

## Manager reply
(2026-11-29) أنجز المساعد backend الجزء الأكبر، وتحققت بنفسي من الآتي:
- ✅ الجداول الستة في مشروع dev، وكلها محمية بقواعد خصوصية (RLS).
- ✅ جرّبت بنفسي: مستخدم غريب لا يرى أي رمز سري ولا أي طفل ولا بيانات أي وليّ أمر. إمام المسجد التجريبي يرى رمز مسجده فقط، ولا يرى بيانات التواصل مع أولياء الأمور.
- ✅ دالة `time` تعمل وتعيد وقت الخادم.
- ✅ الدالتان `submit-scans` و`staff-mark` منشورتان، وتستعملان كود C-02 نفسه دون نسخه.
- ✅ لا أسرار في الكود؛ ملف `.env` مستثنى من git.
- ⛔ متوقف: الاختبار الكامل للدالتين يحتاج تفعيل «الدخول المجهول» في Supabase. هذه مهمتك U-05، وتستغرق 3 دقائق.
أسئلة مفتوحة سأقررها في مهام التطبيقين (C-04 وC-05)، ولا تحتاج منك شيئاً الآن:
1. الإضافة اليدوية بالاسم: المشرف لا يرى إلا الأطفال الذين حضروا مسجده من قبل، فيلزم بحث محدود للطفل الجديد.
2. طفل بلا هاتف (D13): الجدول يشترط وليّ أمر لكل طفل.
3. صلاحيات المساعدين (D15)، ونقل دور الإمام، وموافقة المسجد من الإدارة: لم تُبنَ بعد.
الحالة: blocked بانتظار U-05.
(2026-11-29، تحديث) بعد أن فعّلت الدخول المجهول شغّلت الاختبار الكامل، فظهر خلل: حساب الخادم لم تكن عنده صلاحية قراءة الجداول. أصلحه المساعد بملف ترحيل جديد يعطي هذا الحساب أقل صلاحية تلزمه فقط: قراءة الجداول، وإضافة الحضور دون تعديله أو حذفه.
ثم أعدت تشغيل الاختبارات بنفسي: 19 من 19 للاختبار الكامل و8 من 8 للاختبار السريع، كلها ناجحة. الرمز الصحيح يُقبل، والمزوّر يُرفض، والمسح المكرر لا يُنشئ يوماً ثانياً، وغير المشرف لا يستطيع تسجيل حضور.
حذفت مستخدمي الاختبار، وأعدت وقت الفجر إلى 06:05. قاعدة البيانات الآن فيها المسجد التجريبي وإمامه فقط.
تحذير «الدخول المجهول» من Supabase مقبول؛ هو مقصود في تصميم التطبيق، وسجّلته في D30. الحالة: review.
(2026-11-29، تحديث 2) شكراً، تحققت من تفعيل الدخول المجهول. بناءً على ملاحظتك في C-02 عدّلت دالة `staff-mark` لترفض مسح البطاقة والإضافة اليدوية خارج نافذة الفجر (D31)، ونشرتها على مشروع dev.
أعدت كل الاختبارات: الكامل ناجح، واختبار «خارج النافذة» ناجح (البطاقة واليدوي مرفوضان). ثم حذفت بيانات الاختبار وأعدت الفجر إلى 06:05. الأسئلة المفتوحة أعلاه ستُحسم داخل C-04 وC-05. الحالة: done.
