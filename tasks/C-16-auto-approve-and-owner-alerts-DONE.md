# C-16: Auto-approve new mosques and alert the owner about new mosques and children
Lane: C · Status: done · Plan: v1.4 · Depends on: C-10 · Estimate: 1 session
Agent / model / effort: backend · opus · high

## Goal
A new mosque can use the app at once (no manual approval), and the owner gets a direct message each time a mosque or a child is added.

## Context (self-contained)
- Backend: Supabase (Postgres + RLS + anonymous auth + Edge Functions), dev project `rijal-alfajr-dev` (`dsnjvvddxfoytzvjrjpc`) only.
- Today: registering a mosque creates `mosques.status = 'pending'`; the TOTP secret is created only on approval (by the owner, by hand).
  The mosque TOTP secret must never reach a child's phone; the service key never reaches any client.
- Owner request: approve automatically, and notify him "directly in some way or by a link" when a mosque or a child account is created.
- Risk of auto-approval: anyone can create a fake mosque. Keep gentle controls: rate-limit registrations per account, keep an owner-only way to
  suspend a mosque (status `suspended`), and list new mosques in the alert so the owner can react.
- Alert channel options (owner picks one; must cost nothing):
  a) **Telegram bot** to the owner's own chat (free, instant on the phone; bot token stored as an Edge Function secret).
  b) **E-mail** via a free tier of an e-mail API (needs an account and a verified sender).
  c) **Daily summary** only (one message per day with counts), using the same channel.
  The product rule "no SMS/WhatsApp notifications" is about users; an alert to the owner is an admin tool. Record this in DECISIONS.
- Child alerts can be many: prefer instant alerts for mosques and a daily count for children (owner decides).

## Files to touch
`supabase/migrations/**` (new migration: auto-approve trigger or function change, `suspended` status, rate limit),
`supabase/functions/notify-owner/**` (new), `supabase/functions/*` that create mosques if needed, tests in `supabase/tests/**`,
`docs/CONTRACTS.md` and `docs/DECISIONS.md` (manager only).

## Steps
- [x] 1. Owner chooses the channel (a/b/c) and instant vs daily for children; manager records the decision. → e-mail (Resend), instant for mosques, daily counts for children (D40).
- [x] 2. Migration: new mosques become `active` with their secret created server-side; `suspended` status; registration rate limit. → `20261214120000_auto_approve_owner_alerts.sql` (status value stays `approved`; 3 per 24 h / 5 total per account).
- [x] 3. `notify-owner` Edge Function, called by a database webhook/trigger on new mosque (and child, or a daily schedule). → pg_net poke on insert + pg_cron daily 05:00 UTC + hourly retry; deployed to dev (v1).
- [x] 4. Tests on dev: register a mosque → active at once, secret not readable by family clients, ~~alert received~~ (moved to U-07: needs the owner's Resend key); clean up test rows. → 24/24 SQL checks pass in a rolled-back transaction, no rows left.

## Done when (verifiable)
- [x] A mosque registered on the live mosque link shows its rotating code right away. (server returns `approved` + secret at once; e2e `wizard.spec.ts` now lands on `home-screen`; 61/61 mosque e2e pass in Chromium + WebKit)
- [ ] ~~The owner receives the alert on his phone (screenshot in Owner notes).~~ → moved to U-07 (owner must create the free Resend account first).
- [x] Security checks pass: no secret or service key in any client bundle; RLS tests pass. (advisor: only accepted lint 0012 per D30; `owner_*` RPCs service_role only)

## Owner notes
(اكتب هنا بالعربية أو الإنجليزية: النتائج، المشاكل، الأسئلة.)
- ✅ بالنسبه لطريقه التنبيه فأفضل البريد اذا كان مجاني «✔ نُفّذ: بريد عبر Resend المجاني (D40)»
- ✅ وبالنسبه لكيفية الاشعارات فيمكن ان ترسل ملخص يومي بالعدد بالنسبه للأطفال «✔ نُفّذ: ملخّص يومي الساعة 8 صباحاً بتوقيت اليمن»
## Manager reply
(2026-12-14) من ملاحظتك في صندوق الملاحظات. أنصح بـ **بوت تيليغرام**: مجاني، ويصلك الإشعار فوراً على جوالك.
تنبيه: الموافقة التلقائية تعني أن أي شخص يستطيع إنشاء مسجد وهمي، فسأضيف حداً لعدد التسجيلات، وزراً لك لإيقاف أي مسجد.
اختر: تيليغرام أم بريد؟ وإشعار فوري لكل طفل جديد، أم ملخّص يومي بالعدد؟ الحالة: todo.

(2026-12-14، الجلسة الثالثة) **انتهت المهمة على الخادم، وبقيت خطوة واحدة بيدك: [U-07](U-07-resend-email-alerts-DONE.md) (10 دقائق).**
- **الموافقة التلقائية تعمل الآن:** أي مسجد جديد يُفعَّل فوراً، ويظهر رمزه مباشرة بلا انتظار.
- **الحماية من المساجد الوهمية:** الحساب الواحد يسجّل 3 مساجد في اليوم على الأكثر، و5 في المجموع.
- **زر الإيقاف لك:** في كل بريد «مسجد جديد» رابط تفتحه، ثم تضغط «إيقاف». المسجد الموقوف يختفي من القائمة، ولا يقبل الحضور،
  وتظهر للإمام رسالة «تم إيقاف حساب المسجد مؤقتاً». ومن الرابط نفسه تعيد تفعيله.
- **التنبيهات بالبريد كما طلبت:** بريد فوري لكل مسجد جديد، وملخّص يومي الساعة 8 صباحاً بتوقيت اليمن فيه الأعداد فقط
  (أطفال جدد، مجموع الأطفال، المساجد، الحضور)، بلا أسماء أطفال.
- **لماذا Resend؟** مجاني (3000 رسالة في الشهر)، ولا يحتاج دوميناً لأن الرسائل تصلك أنت فقط.
- **ما ينقص:** لن يصلك أي بريد قبل أن تنشئ حساب Resend وتضع المفتاح (U-07). ولن يضيع شيء في الأثناء: كل مسجد يُسجَّل الآن سيصلك
  في أول بريد بعد الإعداد.
- **ملاحظة:** شاشة «تم الإيقاف» الجديدة تظهر في الرابط المباشر للتطبيق بعد أن أحفظ التغييرات على GitHub.

### What changed (for agents)
- `supabase/migrations/20261214120000_auto_approve_owner_alerts.sql` (applied to dev): status default `approved` + `suspended`,
  insert policy, `mosques_rate_limit`, `owner_alerted_at`, `private.settings|mosque_admin_tokens|owner_digests`, pg_net poke trigger,
  `owner_*` RPCs (service_role only), pg_cron jobs. Dev row `private.settings('notify_owner_url')` set by SQL (not in the migration).
- `supabase/functions/notify-owner/index.ts` (new, verify_jwt=false) + `supabase/config.toml`; `_shared/http.ts` status type.
- Mosque app: `suspended` → `suspended-screen` (`App.tsx`, `screens/Waiting.tsx`, i18n ar/en/fr); `packages/core` `Mosque.status` type.
- Tests: `supabase/tests/rls_policies.test.sql` (registration now approved at once + C-16 block), mosque e2e mocks (`registerStatus`),
  new e2e `C-16: a mosque suspended by the owner…` (ar, RTL; screenshot `apps/mosque/e2e/screenshots/ar-suspended.png`).
- Docs: D40 in `docs/DECISIONS.md`, "Mosque status and owner alerts" in `docs/CONTRACTS.md`. Owner follow-up: U-07.
