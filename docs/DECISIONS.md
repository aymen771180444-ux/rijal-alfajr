# Decisions log (authoritative)

Source: the plan doc «خطة مشروع تطبيق رجال الفجر», v1.4, all approved by the owner on 2026-11-29.
If a task, comment or older text disagrees with this file, this file wins. Only the manager edits it; add new rows at the end.

| # | Decision |
|---|---|
| D1 | Streak is global per child, continuous, never tied to prizes, follows the child across mosques. |
| D2 | Prizes and challenges are optional per mosque; a mosque with no prizes still has streaks (and later leaderboards). |
| D3 | Attendance window = Fajr time set by the mosque ± 1 hour, in the mosque's time zone. Countdown shown outside the window. Imam confirms the Fajr time (we may suggest it). |
| D4 | Anti-cheat is gentle; the imam is the main control; no geolocation; no punishments. |
| D5 | Rotating code every 30 s (TOTP-style), generated offline on the mosque device; server verifies; ±1 step tolerance; device clock offset calibrated against server time. |
| D6 | Child phone works offline: scans accepted and shown immediately as "pending"; synced later; up to 7 days since last sync, then daily reminder to connect. TOTP secret never on the child's phone. |
| D7 | Child data: first name, father's name, age, country. Guardian contact is never shown to the imam. No children's photos in the app. |
| D8 | Account created instantly (anonymous). Linking Google or email is optional. No SMS. |
| D9 | Two PWAs (family, mosque) + admin web panel; contributor portal later. Must work on iOS and Android, all major browsers. Stores later (Capacitor). |
| D10 | Languages: Arabic, English, French. Name stays «رجال الفجر» / Rijal Al-Fajr in all languages. |
| D11 | Pocket card: small paper, QR + first name only. Old cards stay valid when a new one is printed; imam keeps a print list of kids who lost/forgot cards. |
| D12 | Siblings on one phone: one scan, then choose who attended. |
| D13 | A child without a phone is registered by the imam (card or manual). A child cannot register a friend from his phone. |
| D14 | Mosque registration: country → province/state dropdowns, then name and city as text, type (jami/masjid/musalla), map pin, photo, imam WhatsApp. Admin approves within 1 day; email to admin per request. |
| D15 | Up to 4 assistants per mosque with permissions given by the imam. Mosque account belongs to the mosque; the manager role can be transferred. Data stays with the mosque; no export of children's data. |
| D16 | Imam sees his mosque's kids, streaks, challenge progress and leaderboards. No Excel/reports, no mass messaging. |
| D17 | Challenges: any duration; badge for winners; optional prize image + description; start/end dates; notify kids; kid joins; late join until day 3; days count for both streak and challenge; attendance elsewhere counts up to 30% (imam can change); "30 of 40" mode optional per challenge; a child may join several challenges of one mosque only. |
| D18 | Winners: one child, a set number, or everyone who completes (imam chooses). If limited, first to complete gets priority; others get the badge and a thank-you; remaining prizes visible before joining. Winners shown 3–5 days by name and badge, no photos in-app. |
| D19 | Supervisor may add a day manually for the same day only, logged under his name. No editing of past days. |
| D20 | Excuse days: 3 per 40, requested by guardian, approved by supervisor. Travel to an unregistered mosque = excuse day. |
| D21 | Child auto-switches primary mosque after 14 days of attending another mosque (or by choice). |
| D22 | Leaderboards: mosque/country/world, age filter, first name only, guardian can hide; ties → younger child first. Banned-words list + report button for imam. |
| D23 | Badges repeatable (two 7-day badges possible). Fire icon. No sound for now. No in-app sharing, no certificates for now. No global live counter. |
| D24 | Reminder 30 min before Fajr, default sound and time, guardian can change or turn off. App notifications only. |
| D25 | Open source with no secrets in the repo. |
| D26 | Marketing: Instagram, TikTok, Facebook, X first; WhatsApp second; no Snapchat. Demo first; progress never depends on anyone else agreeing. |
| D27 | Posters: an A4 sheet with a QR to the app, designed in Canva, printed by the imam. |
| D28 | Streak break rule (2026-11-29, C-02): a missed day breaks `current` only once that day's window has closed with no attendance. Before or during today's window the run ending yesterday stays alive. No grace day: if yesterday's window closed with no attendance, `current` is already 0. |
| D29 | Attendance date near midnight (2026-11-29, C-02): the date is the local date of the Fajr whose window contains the scan, so one Fajr never yields two dates (e.g. Fajr 00:30, scan at 23:45 the evening before belongs to the next date). |
| D30 | Supabase advisor lint 0012 `auth_allow_anonymous_sign_ins` is accepted (2026-11-29): anonymous users are the normal app users (instant accounts); every policy still limits them to their own rows or their own mosque. The C-03 "no security warnings" check excludes this lint and the dashboard-only leaked-password toggle. |
| D31 | Window for every attendance way (2026-11-29, owner note on C-02): all three ways (child scan, staff card scan, staff manual add) are accepted only inside the mosque's Fajr window. Outside it the mosque app shows only the countdown (no code, no card scanner, no manual add) and `staff-mark` rejects with `outside_window` (422). Keeps the app for Fajr attendance only. |
| D32 | Campaign message (2026-11-29, owner): «إن جاهروا هم بالمعاصي فجاهر أنت بالطاعات» is a core argument of the campaign, used in marketing phases, posts and videos. See `docs/MARKETING.md`. |
| D33 | v0.1 demo answers to the C-03 open questions (2026-11-29): (1) Child without a phone (D13): the imam registers him from the mosque app; the imam's account inserts its own `guardians` row, then the child with `guardian_id` = imam and `primary_mosque_id` = his mosque, then prints the card or marks him manually. A proper mosque-held child model comes later. (2) Manual search covers only children staff can already see (attended this mosque before, or registered by this imam); a family-app child who never attended scans the code or shows his card the first time. (3) No admin panel in v0.1: the manager approves pending mosques by SQL on dev. (4) Mosque time zone defaults to the device zone (the imam registers at the mosque), editable from a list; no pin-to-zone lookup in v0.1. (5) The family app cannot verify codes (no secret): it stores scans as pending; if the mosque is cached and the scan is outside the window it shows the gentle 'not Fajr time' message and stores nothing; an unknown mosque offline is stored pending with the device date and the server sets the real date. |
| D34 | Apple-quality look on every device (2026-11-29, owner note on C-04): Apple system fonts on Apple devices; elsewhere bundled, self-hosted look-alikes (Inter for Latin + IBM Plex Sans Arabic for Arabic, unless the owner picks another); Apple HIG type scale, weights 400–700; iOS-style sheets and pickers replace every native `<select>`; the country picker shows SVG flags; shared components live in a new `packages/ui`. Work in C-07. |
| D35 | Fajr time is automatic and daily (2026-11-29, owner): computed every day from the mosque's location with a calculation method chosen by country, plus an imam offset in minutes (−30…+60). At registration the app proposes today's Fajr and asks "Is Fajr at HH:mm?" — OK, or enter the correct time (stored as the offset). A fixed manual time stays possible (`fajr_mode = 'fixed'`). The attendance window uses that day's Fajr. |
| D36 | Time zone is never asked (2026-11-29, owner): taken from the phone (or the map pin / country) automatically; changeable only behind an "advanced" row. |
| D37 | One input per screen (2026-11-29, owner): child onboarding and mosque registration are step-by-step wizards (one question per screen, progress dots, back button, playful for kids). Mosque name and city are two fields on the same screen and shown together as «name – city». After "check again" on a pending mosque, a dialog says the request is being processed and the account opens soon. |
| D38 | Small UI rules (2026-11-29, owner): the week strip runs Saturday → Friday in every language; the language control keeps a fixed order (العربية · English · Français) in every direction, each with a letter badge (ع · EN · FR), no flags; regions (province/state) are listed for every country (Unicode CLDR subdivision names, ar/en/fr); the imam app prints pocket cards on A4 sheets, 3 columns × N rows with cut marks. |
| D39 | Offline grace (2026-11-30, manager, from the C-06 tester pass): the server accepts a pending scan up to 30 days after `scannedAt`; the phone still blocks new scans after 7 days without a clean sync (D6). A pending day is never lost because the phone reconnected late. |
