# Rijal Al-Fajr (رجال الفجر)

A free, open-source charity app that records children's Fajr attendance in the mosque by QR scan.
Two PWAs: `apps/family` (kids/parents) and `apps/mosque` (imam), shared logic in `packages/core`,
shared UI kit in `packages/ui`, backend (Postgres, RLS, Edge Functions) in `supabase/`.

## Run locally

Needs Node 20+ and npm.

```sh
npm install
cp .env.example .env        # then fill in the values (never commit .env)
npm run dev:family          # http://localhost:5173
npm run dev:mosque          # http://localhost:5174
```

Environment variables (names only, from `.env.example`; both apps read the single root `.env`):

| Name                     | What                                     |
| ------------------------ | ---------------------------------------- |
| `VITE_SUPABASE_URL`      | Supabase project URL                     |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon (public) key — never the service key |

Without them the apps still open and work offline, but nothing reaches a server.

## Tests

```sh
npm test                           # unit tests (Vitest, packages/core)
npm run coverage -w packages/core  # same, with coverage (≥ 90 % lines)
npm run lint                       # ESLint
npx prettier --check apps packages scripts
npx playwright install chromium webkit   # once
npx playwright test                # e2e, both apps, Chromium + WebKit
E2E_APP=family npx playwright test # one app only (family | mosque)
```

Playwright builds each app and serves it with `vite preview` (family on 4173, mosque on 4174).
E2E never talks to a real Supabase project: every Supabase call is mocked with `page.route`.

## Build

```sh
npm run build    # builds apps/family/dist and apps/mosque/dist
```

## Deploy to Vercel

Live demo (v0.1.0, dev data): family https://rijal-alfajr-two.vercel.app · mosque https://rijal-alfajr-pkcm.vercel.app

Two Vercel projects from the same GitHub repo, one per app. Each app has a `vercel.json`
(SPA rewrite to `index.html`, `sw.js` / manifest never cached, hashed `assets/` cached for a year).

| Setting                                | Family app          | Mosque app          |
| -------------------------------------- | ------------------- | ------------------- |
| Root Directory                         | `apps/family`       | `apps/mosque`       |
| Framework preset                       | Vite                | Vite                |
| Install command (from `vercel.json`)   | `cd ../.. && npm ci` | `cd ../.. && npm ci` |
| Build command (from `vercel.json`)     | `cd ../.. && npm run build -w apps/family` | `cd ../.. && npm run build -w apps/mosque` |
| Output directory                       | `dist`              | `dist`              |
| "Include files outside the root directory" | on (default)    | on (default)        |

Then in each project, **Settings → Environment Variables**, add `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` (Production and Preview), and redeploy. Vite reads them at build time.

Updates: the service worker uses "prompt" mode. After a deploy, open apps show a small
"New version — reload" banner; nothing reloads by itself and IndexedDB (pending days) is never cleared.

## License

See `LICENSE`.
