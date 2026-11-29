# C-05: Mosque app screens
Lane: C · Status: todo · Plan: v1.4 · Depends on: C-02 · Estimate: 1 session
Agent / model / effort: ui-builder · sonnet · medium

## Goal
An imam can register his mosque, show the rotating code at Fajr, and see who attended — including kids without phones.

## Context (self-contained)
- Register mosque: country dropdown → province/state dropdown (from a static list per country; free text if a country has no list yet)
  → mosque name and city as text → type (jami / masjid / musalla) → pin on a map → photo → imam WhatsApp number. Status "pending" until approved.
- Settings: Fajr time 'HH:mm' (imam confirms; we may suggest one), mosque time zone (auto from the pin, editable), up to 4 assistants (later task).
- Code screen: inside the window (Fajr ± 60 min, mosque time) show a big QR `RAF1|mosqueId|step|code`, refreshing every 30 s,
  with a thin progress ring. Outside the window show a countdown to the next opening — no code.
  Code generated offline from the stored mosque secret (`generateCode` from packages/core). Screen stays awake (Wake Lock API where supported).
- Today list: children present today (first name, father's name, age, streak), newest first.
- Card scan: imam scans a pocket card `RAFC1|childId` → marks present via `staff-mark`.
- Manual add: search by first name + father's name + age + country (normalized Arabic), mark present for today only.
- Window only (D31): card scan and manual add are available only inside the window, like the code. Outside it the screen shows only
  the countdown; the today list stays readable. The server also rejects with `outside_window` (422), so show a gentle message for it.
- All text via i18n (ar/en/fr), RTL first, iOS-style.

## Files to touch
`apps/mosque/src/**`, `apps/mosque/e2e/**`, new keys in `packages/core/src/i18n/*.json`, `packages/core/src/data/regions/*.json`.

## Steps
- [ ] 1. Registration flow with dropdowns and map pin.
- [ ] 2. Code screen with countdown and wake lock.
- [ ] 3. Today list, card scan, manual search/add.
- [ ] 4. Playwright with a mocked clock: before window → countdown; inside → code changes every 30 s.

## Done when (verifiable)
- [ ] Playwright passes on Chromium and WebKit, including the mocked-clock test.
- [ ] Code works with the network off.
- [ ] Screenshots correct in ar/en/fr.

## Owner notes

## Manager reply
