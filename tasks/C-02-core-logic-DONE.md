# C-02: Core logic — TOTP, window, streak, normalize
Lane: C · Status: done · Plan: v1.4 · Depends on: C-01 · Estimate: 1 session
Agent / model / effort: core-logic · opus · high

## Goal
Correct, fully tested pure functions that both apps and the server share.

## Context (self-contained)
- Rotating code: per-mosque 32-byte secret. `step = floor((nowUtcMs + offsetMs)/30000)`.
  `code = base32(first 8 bytes of HMAC-SHA256(secret, mosqueId + ':' + step))`. QR payload `RAF1|mosqueId|step|code`.
  Valid if code matches and |step − serverStep| ≤ 1. Use Web Crypto so it runs in browsers and Deno.
- Card payload: `RAFC1|childId`.
- Window: Fajr time 'HH:mm' set by the mosque in its IANA time zone; window = Fajr ± 60 min. Attendance date = local date in the mosque zone.
  Use `Intl.DateTimeFormat` with `timeZone`; no hand-written DST math.
- Streak: from dates (pending or confirmed) → `{current, longest, total, pendingCount}`. One attendance per child per date.
  `current` breaks only after today's window has closed with no attendance.
- Normalize (comparison only): remove tashkeel and tatweel; أ/إ/آ→ا; ى→ي; ة→ه; trim; collapse spaces.

## Files to touch
`packages/core/src/{types,totp,qr,window,streak,normalize}.ts` and matching `*.test.ts`; export from `packages/core/src/index.ts`.

## Steps
- [x] 1. Types exactly as in the contracts (Child, Mosque, Attendance, LocalDate).
- [x] 2. `generateCode`, `verifyCode`, `encodeMosqueQR`, `parseQR` (returns typed result or error, never throws on bad input).
- [x] 3. `isInWindow`, `nextWindowStart`, `localDateFor`.
- [x] 4. `computeStreak`, `dedupeAttendance`.
- [x] 5. `normalizeName`.
- [x] 6. Tests: clock skew ±1 step accepted, ±2 rejected; DST days for Europe/Paris and America/New_York; mosque near midnight;
      double scan same day; streak break rules; Arabic name pairs (محمد/محمّد, أحمد/احمد, مصطفى/مصطفي).

## Done when (verifiable)
- [x] `npm test` passes (77 tests); line coverage 100% on all five logic files (manager re-ran it).
- [x] No use of `Date.now()` inside logic (manager grep: none).

## Owner notes
كنت افكر انه من الافضل لو كان كود المسح لا يظهر الا في النافذه الزمنيه لتجنب استخدام التطبيق لاغراض ثانيه غير متابعه حضور صلاة الفجر

## Manager reply
(2026-11-29) أنجز المساعد core-logic هذه المهمة، وأعدت أنا تشغيل كل الفحوص بنفسي: 77 اختباراً ناجحاً، وتغطية 100% للأسطر، ولا أخطاء في الأنواع ولا في lint، ولا استعمال لـ Date.now داخل المنطق.
ما يفعله الكود ببساطة: يولّد رمز المسجد كل 30 ثانية ويتحقق منه، ويقرأ رموز QR، ويحسب نافذة الحضور (ساعة قبل الفجر وساعة بعده بتوقيت المسجد)، ويحسب المواظبة، ويقارن الأسماء العربية (محمد = محمّد).
قراران سجّلتهما في DECISIONS (D28 وD29):
- D28: يوم الغياب لا يكسر المواظبة إلا بعد أن تُغلق نافذة ذلك اليوم دون حضور. لا يوجد يوم سماح.
- D29: إذا كان الفجر قرب منتصف الليل، فالمسح قبل منتصف الليل يُحسب لتاريخ الفجر نفسه، فلا يُنتج فجر واحد تاريخين.
لم يُختبر بعد على Deno (بيئة خوادم Supabase)؛ سيتحقق منه مساعد C-03 عند نشر الدوال. الحالة: review.
(2026-11-29، رداً على ملاحظتك) فكرتك صحيحة، وهي مطبّقة أصلاً على رمز المسجد: خارج النافذة تعرض شاشة المسجد عدّاً تنازلياً فقط، والخادم يرفض أي مسح خارجها.
لكني وجدت ثغرة صغيرة بسببها: مسح بطاقة الطفل والإضافة اليدوية كانا يعملان في أي ساعة. أغلقتها الآن، فصارت الطرق الثلاث كلها لا تعمل إلا في نافذة الفجر. سجّلت ذلك في D31، ونجحت الاختبارات.
يوم السماح: أبقيته «لا يوجد» لأن «أيام العذر» (D20: 3 أيام لكل 40 يوماً بموافقة المشرف) ستغطي السفر والمرض لاحقاً. إن أردت تغييره فاكتب ذلك هنا في أي وقت. الحالة: done.
