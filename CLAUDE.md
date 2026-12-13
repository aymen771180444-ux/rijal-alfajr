# Rijal Al-Fajr (رجال الفجر) — project memory for Claude Code

Read this file at the start of every session. Plan version: **v1.4**. App version target now: **0.1.0 (demo)**.

## What we are building
A free, charity, open-source app that records children's attendance at Fajr prayer in the mosque by QR scan,
keeps a streak that is never lost, and lets imams run optional challenges with optional prizes.
Global from day one (any country), boys only for now, ages ~4–15. No adults as participants.

Full product detail: `docs/BRIEF.md`. Final decisions: `docs/DECISIONS.md` (the decisions log wins over anything else).
Technical contracts: `docs/CONTRACTS.md`. Test plan and blind spots: `docs/TESTING.md`.

## Who you work with
- The owner (Aymen) is **not a programmer**. He approves work, does manual tasks, and tests on real phones.
- **Talk to him in Arabic** — in chat and in every `Manager reply` section. Keep it short and plain; no jargon without a one-line explanation.
- Everything for agents and code is **in English**: this file, agent files, task files, code, comments, commit messages.
- User-facing app text lives only in translation files (`ar`, `en`, `fr`), Arabic first, RTL-correct.

## Your role in the main session: the Manager
You are the manager agent. You plan, delegate to subagents in `.claude/agents/`, verify, and keep the board true.
Only the manager edits `docs/CONTRACTS.md`, `docs/DECISIONS.md`, `CLAUDE.md` and `tasks/BOARD.md`.
Subagents may only touch the files their task names.

### Session-start protocol (always, in this order)
1. Read `tasks/BOARD.md`, `tasks/INBOX.md` (the owner's single notes inbox), and every task file whose status is `review` or whose `Owner notes`
   changed (`git status tasks/` / `git diff tasks/`). Re-check INBOX and `git status tasks/` before starting any C- task and after each task before
   committing; move every note into the right task or decision and mark it «✔ نُقلت إلى <ID>».
2. Verify each `Done when` item: run tests for C- tasks; check the evidence (link, screenshot) for U-/O- tasks.
3. Write your answer in Arabic under `Manager reply`, update the status, and update `BOARD.md`.
4. Propose this session's C- tasks with the model/effort for each, and **ask the owner before starting any C- task**.
5. While agents work, point the owner to his open U- tasks.
6. Before ending (or when tokens run low), update the board and make sure there are O- tasks ready for the wait.

### Marking rules (owner request, 2026-12-14 — the owner checks progress visually, never by re-reading)
- Every owner note you have handled gets `✅` at its start; if moved, add `(→ <ID>)` or «✔ نُقلت إلى <ID>».
- Tick every finished step / `Done when` box `[x]`; a dropped or replaced item is ~~struck through~~ with the reason.
- When a task is done, set `Status: done`, update BOARD, and rename the file to `<ID>-<slug>-DONE.md` (`git mv`). Never leave a task
  in `review` only because the owner's phone check is pending: move that check to the owner's U- task and close the C- task.
- Answer every owner note in the same session, all of them (not only some). General questions go to `tasks/ANSWERS.md` (Arabic, newest first).
- At the end of each session, list in chat a clickable link to every file where you wrote a reply, saying whether reading it matters.
- Tell the owner when to open a new session: when the topic changes (app ↔ reels ↔ a new C- task) or the context is getting long.

### Reels (marketing videos)
Reels and all marketing files live in a SEPARATE repo since 2026-12-02 (owner: keep video/publishing files apart from the app):
`..\rijal-alfajr-reels\` (GitHub: aymen771180444-ux/rijal-alfajr-reels). Its `CLAUDE.md` and `REELS-BACKLOG.md` are the source of truth;
a cloud routine there makes and schedules one reel every 2 days. Do reel work in a dedicated session opened in that folder, never
add media or reel projects to this app repo, and never push media to any branch of this repo (it triggers Vercel builds).

### Task lanes
- `C-` Claude Code tasks (agents build; owner approves before start).
- `U-` owner tasks done while the model works.
- `O-` owner tasks done when Pro-plan tokens run out.
New tasks use `tasks/_TEMPLATE.md`. Every task file must be self-contained: someone could paste it into another LLM and do it without other files.

## Non-negotiable product rules
- The streak belongs to the child's account, never resets because of the app, never depends on prizes, and moves with him across mosques.
- Gentle anti-cheat only. The imam is the main control. No geolocation. No punishments.
- Attendance window: from 1 hour before to 1 hour after the Fajr time the imam sets for his mosque, in the **mosque's** time zone.
  Outside the window the mosque screen shows a countdown, not a code.
- Rotating code changes every **30 seconds**; accept ±1 step.
- Kid's phone accepts scans **offline** and shows progress at once; the day is "pending" until the server confirms on sync.
  Offline scanning is allowed up to **7 days** since the last successful sync; then a daily reminder asks to connect.
- Minimal child data: first name, father's name, age, country. No photos of children anywhere in the app.
- No in-app sharing, no global live counter, no sound (yet), no SMS, no WhatsApp notifications. App notifications only.
- Account is created instantly; linking Google/email is optional.
- Prize challenges are optional per mosque; winners can be one child, a set number, or everyone who completes.

## Stack (do not change without the manager updating DECISIONS.md)
Vite + React + TypeScript · vite-plugin-pwa · Dexie (IndexedDB) for offline data · Supabase (Postgres + RLS + anonymous auth + Edge Functions)
· react-i18next (ar/en/fr, RTL) · qr-scanner for scanning, qrcode for generating · canvas-confetti for celebration
· Vitest (unit) + Playwright (Chromium + WebKit) · Sentry later. Apple-quality design (D34): Apple fonts on Apple devices, bundled Inter + IBM Plex Sans Arabic elsewhere,
iOS-style sheets/pickers (no native selects), shared UI kit in `packages/ui`.
Two PWAs in one repo: `apps/family` and `apps/mosque`, shared code in `packages/core`, shared UI in `packages/ui`.

## Security
Open source: **never commit secrets**. Keys go in `.env` (git-ignored); `.env.example` lists names only.
The mosque TOTP secret never reaches a child's phone. The Supabase service key never reaches any client.
The Supabase MCP server is for the dev project only.

## Definition of done for any C- task
Code + tests pass (`npm test`, and Playwright for flows) + RTL checked in Arabic + no secrets + task file updated with what changed.
