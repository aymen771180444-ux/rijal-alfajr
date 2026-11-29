# C-02: Core logic — TOTP, window, streak, normalize
Lane: C · Status: todo · Plan: v1.4 · Depends on: C-01 · Estimate: 1 session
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
- [ ] 1. Types exactly as in the contracts (Child, Mosque, Attendance, LocalDate).
- [ ] 2. `generateCode`, `verifyCode`, `encodeMosqueQR`, `parseQR` (returns typed result or error, never throws on bad input).
- [ ] 3. `isInWindow`, `nextWindowStart`, `localDateFor`.
- [ ] 4. `computeStreak`, `dedupeAttendance`.
- [ ] 5. `normalizeName`.
- [ ] 6. Tests: clock skew ±1 step accepted, ±2 rejected; DST days for Europe/Paris and America/New_York; mosque near midnight;
      double scan same day; streak break rules; Arabic name pairs (محمد/محمّد, أحمد/احمد, مصطفى/مصطفي).

## Done when (verifiable)
- [ ] `npm test` passes with ≥ 90% line coverage on these files.
- [ ] No use of `Date.now()` inside logic (time is a parameter).

## Owner notes

## Manager reply
