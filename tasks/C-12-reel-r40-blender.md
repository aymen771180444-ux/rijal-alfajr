# C-12: Reel R-40 «جائزة أم لا جائزة؟» — first reel with Blender 3D
Lane: C · Status: todo · Plan: v1.4 · Depends on: C-11 (reel workflow), owner's Blender MCP setup · Estimate: 1–2 sessions
Agent / model / effort: manager (Blender MCP + Remotion) · opus · high

## Goal
A 1080×1920 reel (~32 s) that asks parents a fair debate question — reward a child for Fajr or not? — to bring comments and
reach, with 3D scenes made in Blender and Arabic text/voice/subtitles added in Remotion.

## Context (self-contained)
- Project: «رجال الفجر», a free charity app that counts children's Fajr attendance by QR scan, keeps a streak, and lets each
  mosque choose optional prizes (one winner / top N / everyone who completes). Account @rijal.al.fajr.
- Rules: no faces on people, no photos of real children, no music (light SFX), subtitles for every line, easy Fusha voice
  ("Mazen Lawand", ElevenLabs `rPNcQ53R703tTmtue1AT`, eleven_v4). Debate reel = show both sides fairly, no verdict, no mocking.
- Why hybrid: Blender text objects do not shape Arabic (letters come out separated and left-to-right). So Blender renders only
  the 3D picture (no text) as PNG sequences / MP4 clips; Remotion adds Arabic titles, subtitles, voice and SFX, exactly like
  `marketing/reels-01/`.
- Blender 5.3 is installed at `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`. Live control via the Blender MCP
  add-on (owner sets it up); fallback: headless `blender.exe -b <file>.blend -P script.py`.
- Render budget: EEVEE (not Cycles), 1080×1920, 30 fps, keep each shot ≤ 10 s so renders stay short on the owner's PC.

Script draft (owner may edit before the voice is generated):
| Time | 3D picture (Blender) | Narration |
|---|---|---|
| 0–4 s | Dawn sky, a big golden balance scale slowly turns into view; a mosque silhouette behind | سؤالٌ يختلف عليه الآباء: هل تكافئ طفلك على صلاة الفجر؟ |
| 4–13 s | A gift box drops on the right pan; the scale tilts towards it; a faceless child walks happily to the mosque | فريقٌ يقول: نعم. الجائزةُ تشجّعه في البداية، حتى تصبح الصلاةُ عادةً يحبّها. |
| 13–22 s | A glowing lantern/crescent lands on the left pan; the scale tilts back; the gift box fades | وفريقٌ يقول: لا. نخاف أن يصلّي من أجل الجائزة، فإذا توقفت الجائزة… توقّف. |
| 22–27 s | The scale swings and settles level; camera rises | وبين الرأيين… أطفالٌ يحتاجون من يعينهم على الفجر. |
| 27–32 s | Scale level, a big question mark of light above it; logo at the end (Remotion) | وأنت، مع أيّ فريق؟ اكتب رأيك في التعليقات… وتابعنا لنعرض الرأي الآخر. |
On screen (Remotion): «جائزة؟» on the right side, «بلا جائزة؟» on the left, a "vote in comments" prompt at the end.

## Files to touch
`marketing/reels-02/**` (Blender files under `marketing/reels-02/blender/`, renders in git-ignored `out/`), this task file,
`tasks/REELS-BACKLOG.md` (status of R-40).

## Steps
- [ ] 1. Owner approves/edits the script; generate the voice (2 takes), owner picks one.
- [ ] 2. Build the 3D scene in Blender (scale, gift, lantern, mosque, faceless child, dawn light, camera moves); save `.blend`.
- [ ] 3. Render each shot with EEVEE to PNG/MP4 clips timed to the narration.
- [ ] 4. Remotion project `marketing/reels-02/`: clips + Arabic titles + subtitles + voice + SFX; stills review.
- [ ] 5. Render MP4 + cover; owner approves; upload to Drive «رجال الفجر — مواد النشر/01 الريلز (لكل ريلز مجلد)/R-40 — جائزة أم لا جائزة؟» (files named `R-40 — …`) with a caption doc.

## Done when (verifiable)
- [ ] `reel-02.mp4` is 1080×1920, length matches the narration, Arabic text joined and right-to-left.
- [ ] Both sides are presented fairly; no faces; no music.
- [ ] Owner approves the draft.

## Owner notes
(اكتب هنا بالعربية أو الإنجليزية: النتائج، المشاكل، الأسئلة.)

## Manager reply
(The manager answers here, in Arabic, at the next session.)
