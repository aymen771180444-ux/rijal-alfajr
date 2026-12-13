# C-16: Auto-approve new mosques and alert the owner about new mosques and children
Lane: C · Status: todo · Plan: v1.4 · Depends on: C-10 · Estimate: 1 session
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
- [ ] 1. Owner chooses the channel (a/b/c) and instant vs daily for children; manager records the decision.
- [ ] 2. Migration: new mosques become `active` with their secret created server-side; `suspended` status; registration rate limit.
- [ ] 3. `notify-owner` Edge Function, called by a database webhook/trigger on new mosque (and child, or a daily schedule).
- [ ] 4. Tests on dev: register a mosque → active at once, secret not readable by family clients, alert received; clean up test rows.

## Done when (verifiable)
- [ ] A mosque registered on the live mosque link shows its rotating code right away.
- [ ] The owner receives the alert on his phone (screenshot in Owner notes).
- [ ] Security checks pass: no secret or service key in any client bundle; RLS tests pass.

## Owner notes
(اكتب هنا بالعربية أو الإنجليزية: النتائج، المشاكل، الأسئلة.)

## Manager reply
(2026-12-14) من ملاحظتك في صندوق الملاحظات. أنصح بـ **بوت تيليغرام**: مجاني، ويصلك الإشعار فوراً على جوالك.
تنبيه: الموافقة التلقائية تعني أن أي شخص يستطيع إنشاء مسجد وهمي، فسأضيف حداً لعدد التسجيلات، وزراً لك لإيقاف أي مسجد.
اختر: تيليغرام أم بريد؟ وإشعار فوري لكل طفل جديد، أم ملخّص يومي بالعدد؟ الحالة: todo.
