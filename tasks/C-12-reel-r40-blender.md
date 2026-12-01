# C-12: Reel R-40 «جائزة أم لا جائزة؟» — first reel with Blender 3D
Lane: C · Status: done · Plan: v1.4 · Depends on: C-11 (reel workflow), owner's Blender MCP setup · Estimate: 1–2 sessions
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
- [x] 1. Owner approves/edits the script; generate the voice (2 takes), owner picks one.
- [x] 2. Build the 3D scene in Blender (scale, gift, lantern, mosque, faceless child, dawn light, camera moves); save `.blend`.
- [x] 3. Render each shot with EEVEE to PNG/MP4 clips timed to the narration.
- [x] 4. Remotion project `marketing/reels-02/`: clips + Arabic titles + subtitles + voice + SFX; stills review.
- [x] 5. Render MP4 + cover; owner approves; upload to Drive «رجال الفجر — مواد النشر/01 الريلز (لكل ريلز مجلد)/R-40 — جائزة أم لا جائزة؟» (files named `R-40 — …`) with a caption doc.

## Done when (verifiable)
- [x] `reel-02.mp4` is 1080×1920, length matches the narration, Arabic text joined and right-to-left.
- [x] Both sides are presented fairly; no faces; no music.
- [x] Owner approves the draft (2026-12-01).

## Owner notes
(اكتب هنا بالعربية أو الإنجليزية: النتائج، المشاكل، الأسئلة.)

## Manager reply
(The manager answers here, in Arabic, at the next session.)
(2026-12-01) What changed: voice take 1 (29 s). Blender scene built by `marketing/reels-02/blender/build_scene.py` (headless,
EEVEE, transparent PNG frames, ~1 s/frame; live MCP control was not loaded in this session). Remotion layer in
`marketing/reels-02/src/` (sky, «جائزة أم لا جائزة؟», side labels نعم/لا, glowing ؟, vote pills, subtitles, voice, SFX incl. new
thud/down). Render: re-run Blender (`blender.exe -b blender/r40.blend -o public/frames/f-#### -F PNG -a`, 1.2 GB, git-ignored), then
`npx remotion render Reel out/reel-02.mp4` → 1080×1920, 30.8 s. Fixed @remotion/fonts pinned to 4.0.544 (mismatch broke renders).
The faceless child from the script draft was dropped; the scale tells the story.

صنعتُ مسودة R-40 بمشاهد ثلاثية الأبعاد من Blender (ميزان ذهبي، هدية، فانوس، مسجد) والنص العربي من Remotion. ٣١ ثانية. شاهدها وأخبرني بأي تعديل. الحالة: review.
(2026-12-01) Owner approved. Uploaded to Drive «01 الريلز/R-40 — جائزة أم لا جائزة؟» (video re-encoded CRF 22 → 6.5 MB, because Drive uploads from here are limited to 10 MB), cover and caption doc. Status: done.
اعتمدتَ R-40 ورفعته إلى درايف في مجلده مع الغلاف والوصف. الحالة: done.
