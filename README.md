# Rijal Al-Fajr (رجال الفجر)

A free, open-source charity app that records children's Fajr attendance in the mosque by QR scan.
Two PWAs: `apps/family` (kids/parents) and `apps/mosque` (imam), shared code in `packages/core`.

## Commands

- `npm install`
- `npm run dev:family` / `npm run dev:mosque`
- `npm test` (unit) · `npm run e2e` (Playwright) · `npm run build`

Secrets go in `.env` (git-ignored). See `.env.example` for names.
