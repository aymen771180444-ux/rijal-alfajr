# C-17: Visual task board (project map with unread badges)
Lane: C · Status: todo · Plan: v1.4 · Depends on: none · Estimate: 1 session
Agent / model / effort: manager · opus · medium

## Goal
The owner sees the whole project at a glance: phases, the tasks under each phase, which are done, and which have a new manager reply he has
not opened yet.

## Context (self-contained)
- Tasks are Markdown files in `tasks/` (`C-`, `U-`, `O-` prefixes). Each has a `Status:` line, `## Owner notes` and `## Manager reply`.
  Finished tasks end with `-DONE.md`. The owner is not a programmer and works in Arabic (RTL).
- Owner request: a visual network of project phases → task files; a badge on files with a new reply; the badge stays until he opens the file.
- Approach to decide (manager proposes, owner picks):
  a) **Local page**: `scripts/board.mjs` reads `tasks/*.md` and writes `tasks/board.html` (phases as columns, cards per task, status colors).
     "Unread" = the newest `(YYYY-MM-DD)` date in Manager reply is after the date the owner last opened that card (kept in the browser).
  b) **Private claude.ai page (artifact)** with the same view, refreshed by the manager at the end of each session; open state kept per viewer.
- Phases (first draft): 1 Foundations (C-01…C-03, U-01, U-05) · 2 Apps (C-04…C-10, O-01, U-06) · 3 Launch & marketing (U-02…U-04, O-02…O-04,
  reels repo) · 4 Next (C-15, C-16, C-17).
- Never include secrets or the owner's e-mail in the page.

## Files to touch
`scripts/board.mjs` (new), `tasks/board.html` (generated), `tasks/BOARD.md` (manager), `CLAUDE.md` (manager: regenerate the board each session).

## Steps
- [ ] 1. Owner picks a) or b).
- [ ] 2. Build the generator and the page (Arabic, RTL, works on phone and PC).
- [ ] 3. Unread badge: clears only after the owner opens the card.
- [ ] 4. Add "regenerate the board" to the session-end protocol.

## Done when (verifiable)
- [ ] The page shows every task under its phase with the right status, and a task with a new reply shows a badge until opened.
- [ ] Owner confirms it is easier than opening the files one by one.

## Owner notes
(اكتب هنا بالعربية أو الإنجليزية: النتائج، المشاكل، الأسئلة.)

## Manager reply
(2026-12-14) فكرتك واضحة وممكنة: خريطة للمشروع بمراحله، وتحت كل مرحلة مهامها بألوان (مكتملة، قيد العمل، تنتظرك)، وعلى الملف الذي فيه رد جديد شارة لا تختفي حتى تفتحه.
خياران: (أ) صفحة على جهازك تُحدَّث كل جلسة، أو (ب) صفحة خاصة على claude.ai تفتحها من الجوال أيضاً. أنصح بـ (ب). الحالة: todo.
