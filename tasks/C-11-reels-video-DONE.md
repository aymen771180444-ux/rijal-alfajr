# C-11: First animated reel (Arabic, vertical, ~35 s)
Lane: C · Status: done · Plan: v1.4 · Depends on: none · Estimate: 1 session
Agent / model / effort: general-purpose (Remotion skill) · opus · medium

## Goal
A 1080×1920 MP4 reel for Instagram/TikTok (@rijal.al.fajr) that explains why the app exists and asks viewers to message and follow.

## Context (self-contained)
- Message: the «رجال الفجر» campaign is beautiful and trending, but trends fade and things may go back to how they were;
  so we built a streak app: each child has his own QR code to record attendance after Fajr and grow his streak; the imam sees who
  kept coming and for how many days, to give prizes. Free and charitable. "Message us for details, and follow us."
- Owner choices (2026-12-01): easy Fusha narration; flat 2D drawings, **no faces** on any person; light sound effects only, **no music**;
  target length 30–35 s.
- Narration: ElevenLabs, voice "Mazen Lawand" (`rPNcQ53R703tTmtue1AT`), model eleven_v4, take 1 → `marketing/reels-01/voiceover.mp3`
  (≈39 s at natural pace; speed it up to ≈1.1× only if the owner prefers ≤35 s).
- Tool: Remotion (React video framework). Install its official agent skill (`npx skills add remotion-dev/skills`) inside the reel project
  only. Keep the reel project separate from the apps: its own `package.json` in `marketing/reels-01/`, not an npm workspace.
- Visual identity: reuse the apps' colors and fonts (`packages/ui`), IBM Plex Sans Arabic, RTL text. On screen write "QR", not «كيو آر».
- Sound effects must be free to use (self-made or CC0); list their sources in the task file.

Script (narration ↔ screen):
1. 0–6 s — Fajr sky over a minaret, small faceless children walking to the mosque.
   «انتشرت حملةُ «رجالِ الفجر»، وامتلأتِ المساجدُ بالأطفالِ في صلاةِ الفجر. ما أجملَه من مشهد!»
2. 6–13 s — a "trend" line rises then falls; the mosque slowly empties.
   «لكنَّ الترندَ يأتي ويذهب… وحين يهدأُ الحماس، قد يعودُ كلُّ شيءٍ كما كان.»
3. 13–25 s — app logo; a child holds out his QR card, it is scanned (short beep), the day counter climbs 1 → 7 → 30 with a small flame.
   «لذلك صنعنا تطبيقَ «رجالِ الفجر». لكلِّ طفلٍ رمزُ QR خاصٌّ به، يُسجِّلُ به حضورَه بعد الصلاة، فتكبرُ سلسلةُ أيامِه يوماً بعد يوم.»
4. 25–32 s — the imam's screen: a list of children with day counts; a gift box appears.
   «والإمامُ يعرفُ بنظرةٍ واحدة مَن التزم، وكم يوماً حضر، ليُكرِّمَهم بالجوائز.»
5. 32–39 s — logo, @rijal.al.fajr, "message" and "follow" buttons.
   «تطبيقٌ مجانيٌّ وخيريّ. إن كنتَ مهتماً، أرسِلْ لنا رسالةً للتفاصيل… ولا تنسَ المتابعة.»
Scene timings follow the real narration; adjust them to the audio.

## Files to touch
`marketing/reels-01/**` only (plus this task file).

## Steps
- [x] 1. Set up the Remotion project in `marketing/reels-01/` and install the Remotion skill.
- [x] 2. Time each sentence in `voiceover.mp3`; build the five scenes on those timings.
- [x] 3. Add on-screen Arabic captions (short, large) and light sound effects.
- [x] 4. Render `marketing/reels-01/out/reel-01.mp4` (1080×1920, 30 fps) and a still of each scene for review.

## Done when (verifiable)
- [x] `reel-01.mp4` plays, is 1080×1920, and its length matches the narration.
- [x] No faces, no music, Arabic text correct and right-to-left.
- [x] Owner approves the draft (2026-12-01).

## Owner notes
(اكتب هنا بالعربية أو الإنجليزية: النتائج، المشاكل، الأسئلة.)

## Manager reply
(The manager answers here, in Arabic, at the next session.)
(2026-12-01) What changed: Remotion 4.0.544 project in `marketing/reels-01/` (own package.json, not a workspace; official Remotion agent skill in
`marketing/reels-01/.claude/skills`). Scenes in `src/scenes/{Dawn,Trend,App,Imam,Cta}.tsx`, timings in `src/timing.ts` (from silencedetect on the
narration), subtitles of every spoken phrase (reels are often watched muted). Sound effects are synthesised by `scripts/make-sfx.mjs`
(no third-party audio). Fonts: IBM Plex Sans Arabic + Inter (OFL, copied from the repo's @fontsource packages).
Render: `cd marketing/reels-01 && npx remotion render Reel out/reel-01.mp4` → 1080×1920, H.264 + AAC, 39.98 s (`out/` is git-ignored).
Example names in the imam list (أحمد، يوسف…) are made up. The app logo is the current placeholder icon (gold sun on night blue).

صنعتُ المقطع: ٤٠ ثانية، طولي للريلز، بصوت مازن، رسوم بلا وجوه، مؤثرات خفيفة بلا موسيقى، وترجمة مكتوبة لكل جملة لأن كثيراً من الناس يشاهدون بلا صوت.
الملف: `marketing/reels-01/out/reel-01.mp4`. شاهده وأخبرني بأي تعديل (نص، توقيت، ألوان، الشعار). الحالة: review.
(2026-12-01) Owner approved. Manager uploaded the MP4, a cover image and the app icon to the owner's Google Drive folder «رجال الفجر — مواد النشر», with a ready caption doc. Status: done.
اعتمدتَ الفيديو، ورفعته مع صورة الغلاف ووصف جاهز إلى مجلد «رجال الفجر — مواد النشر» في جوجل درايف. الحالة: done.
