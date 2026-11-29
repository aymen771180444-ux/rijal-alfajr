# C-04: Family app screens
Lane: C · Status: doing · Plan: v1.4 · Depends on: C-02 · Estimate: 1 session
Agent / model / effort: ui-builder · sonnet · medium

## Goal
A child (with his guardian) can register, print his pocket card, scan the mosque code and see his streak grow with a celebration.

## Context (self-contained)
- Instant start: anonymous account; no email/phone required. Fields: first name, father's name, age (4–15), country (dropdown).
- Several children per phone. Settings (add child, language, delete data) are tucked behind a guardian gear icon, not on the child screen.
- Child home: big fire icon with the current streak number, "longest" and "total" smaller, one big Scan button. Pictures before words.
- Scan: camera via qr-scanner, parse `RAF1|...`. If several children on the phone → "who came today?" with checkboxes.
  Save locally as pending (Dexie) and celebrate at once: confetti + `navigator.vibrate` where supported (not on iOS — that is fine).
  Pending days show a small cloud icon until synced.
- Second scan the same day: friendly "already counted today" — no error.
- Streak broken: comfort message and "beat your record" — never shame.
- Pocket card: printable page, QR `RAFC1|childId` (level H, ≥ 3 cm) and the first name only.
- Camera denied: a clear screen explaining how to allow it on iPhone and Android.
- iOS not installed: banner explaining "Add to Home Screen" so progress is not lost.
- No photos, no sharing, no sound. All text via i18n keys (ar/en/fr), RTL first.

## Files to touch
`apps/family/src/**`, `apps/family/e2e/**`, new keys in `packages/core/src/i18n/*.json`.

## Steps
- [ ] 1. Onboarding + add child.
- [ ] 2. Child home with streak from `computeStreak`.
- [ ] 3. Scanner + sibling chooser + celebration + pending storage.
- [ ] 4. Pocket card print view.
- [ ] 5. Camera-denied and iOS-install helpers.
- [ ] 6. Playwright: full flow with a fake camera feed; screenshots in ar/en/fr.

## Done when (verifiable)
- [ ] Playwright flow passes on Chromium and WebKit.
- [ ] Screenshots show correct RTL in Arabic.
- [ ] Scanning works with no network (pending shown).

## Owner notes

## Manager reply
