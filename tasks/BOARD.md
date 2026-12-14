# Task board — goal: demo v0.1.0

Statuses: todo · doing · review · done · blocked. The manager updates this file every session.
Finished task files end with `-DONE.md`; answers to general owner questions are in `tasks/ANSWERS.md`.
Order matters: C-01 first; C-02 and C-03 can run in parallel after it. C-07 → C-08 → C-09 → C-06, one at a time, so tasks never edit the same app files at once.

| ID | Title | Lane | Agent · model · effort | Depends on | Status |
|---|---|---|---|---|---|
| C-01 | Repo, workspaces, two PWA shells, i18n + RTL, test setup | C | manager · sonnet · low | U-01 | done |
| C-02 | Core logic: TOTP, window, streak, normalize (+ tests) | C | core-logic · opus · high | C-01 | done |
| C-03 | Supabase schema, RLS, Edge Functions `time`, `submit-scans`, `staff-mark` | C | backend · opus · high | C-01, U-01, U-05 | done |
| C-04 | Family app: create child, pocket card, scan, streak, celebration | C | ui-builder · sonnet · medium | C-02 | done |
| C-05 | Mosque app: register mosque, rotating code + countdown, list, card scan, manual add | C | ui-builder · sonnet · medium | C-02 | done |
| C-07 | Apple-quality design pass: fonts, iOS pickers, flags, shared `packages/ui` (D34) | C | ui-builder · opus · high | C-04, C-05 | done |
| C-08 | Automatic daily Fajr time: core calc + server columns + edge functions (D35) | C | core-logic + backend · opus · high | C-07 | done |
| C-09 | Step-by-step wizards, Fajr confirmation, all-country regions, Saturday week, language badges, A4 cards (D36–D38) | C | ui-builder · opus · high | C-08 | done |
| C-06 | Offline queue + sync, independent test pass, deploy demo to Vercel | C | core-logic · opus · high, then tester · sonnet · medium | C-03, C-04, C-05, C-07, C-09, U-01 | done |
| C-10 | Fix the tester defects D-1…D-8 (pending days expire, re-scan after reject, sibling undo, clock, storage, camera text, names) | C | core-logic + backend · opus · high | C-06 | done |
| C-11 | First animated reel (Remotion, Arabic narration by ElevenLabs, ~40 s) | C | general-purpose · opus · medium | — | done |
| C-12 | Reel R-40 «جائزة أم لا جائزة؟» with Blender 3D + Remotion text | C | manager · opus · high | C-11 | done |
| C-13 | Reel R-10 «هل الجوائز تفسد النية؟» ⚖️ (needs scholar review) | C | manager · opus · medium | C-12 | done |
| C-14 | Reel R-50 «٥ نصائح لإيقاظ طفلك للفجر» | C | manager · opus · medium | C-13 | done |
| C-15 | Help, first-use tour, contact links, camera retry, device language, install prompt, demo mode (owner notes) | C | ui-builder · opus · high | C-10 | done |
| C-16 | Auto-approve new mosques + owner alerts for new mosques/children | C | backend · opus · high | C-10 | done |
| C-17 | Visual task board (phases, status colors, unread badges) | C | manager · opus · medium | — | todo |
| U-01 | Create GitHub, Supabase and Vercel accounts | U | — | none | done |
| U-02 | Reserve the handle on Instagram, TikTok, Facebook (X later) | U | — | none | done |
| U-03 | Record the first intro video | U | — | U-02 | done |
| U-04 | Send the ready message to the campaign organizers | U | — | U-02 | todo |
| U-05 | Enable anonymous sign-ins in Supabase (dev) | U | — | U-01 | done |
| U-06 | Test the live demo on a real iPhone and Android phone | U | — | C-06 | todo |
| U-07 | Create a free Resend account and add the e-mail keys in Supabase (owner alerts) | U | — | C-16 | done |
| O-01 | Review the Arabic app text | O | — | C-04 | done |
| O-02 | Design the pocket card and the mosque poster (done via Antigravity bridge) | O | — | none | done |
| O-03 | Collect replies from organizers and imams in one file | O | — | U-04 | todo |
| O-04 | List 20 mosques/initiatives to contact | O | — | none | todo |
