# Reels backlog — ideas to make one by one
Owner: manager. Created 2026-12-01. Language: structure in English, on-screen/voice lines in Arabic.

## How the manager uses this file (read before any reel request)
1. When the owner asks for a reel, show the **available** ideas (status `idea`) grouped by series, one line each, in Arabic.
2. Recommend ONE idea for now, with a two-line reason based on: the current phase (below), what was published last
   (avoid two of the same series in a row), results in the Published log, and where the «رجال الفجر» trend is heading
   (check the web / connected social tools first).
3. After the owner picks, open a C- task from `tasks/_TEMPLATE.md` (one reel = one task), ask before starting, then follow the
   reel workflow (skill `animated-reel`; reference project `marketing/reels-01/`): script → owner picks voice → narration →
   C- task → stills review → MP4 → upload to Google Drive → caption doc.
   Drive layout (owner's rule): «رجال الفجر — مواد النشر» / «01 الريلز (لكل ريلز مجلد)» / one folder per reel named
   `R-xx — <Arabic title>`, holding `R-xx — الفيديو.mp4`, `R-xx — صورة الغلاف.png`, `R-xx — الوصف والهاشتاغات والرد الجاهز` (Google Doc).
   Publishing (owner decision 2026-12-01): the OWNER publishes from Drive by hand. Do not push media to GitHub — the
   `reels-media` branch triggered failing Vercel preview builds. Metricool scheduling only if the owner asks for a specific post.
4. Set the idea's status to `made (C-xx)`; after publishing, add a row to the Published log. Re-read results before recommending.

Statuses: `idea` · `planned (C-xx)` · `made (C-xx)` · `published` · `parked` (waiting for a prerequisite).

## Rules for every reel
- Flat 2D, **no faces**, no photos of real children, no music (light SFX only), subtitles for every spoken line, 1080×1920.
- 20–45 s. The first 2 seconds must be a hook (question, surprising line, or conflict).
- Easy Fusha voice (Mazen Lawand unless the owner chooses another). Free, charity tone. End with one clear ask.
- Religious texts: quote only well-known, sourced texts, show the source on screen, and ask the owner to confirm with a trusted
  scholar before publishing any reel that makes a fiqh claim (marked ⚖️ below).
- Real numbers only (mosques, children, days) — never invented stats. Example names in app screens are fictional.
- Debate reels: ask questions, never mock people, groups, scholars or other campaigns; no sectarian or political fights.

## Current phase (update as the project moves)
**Phase 1 — Launch (Dec 2026):** demo live, 0 pilot mosques, account just started.
Goals now: (1) followers and reach, (2) first 5–10 pilot mosques, (3) volunteers.
Good mix per week: 1 reach/debate reel + 1 idea or trust reel + 1 call (pilots/volunteers). Tutorials matter once mosques join.

## A. Present the idea from other angles
| ID | Title | Hook (first line) | Beats | Ask | Status |
|---|---|---|---|---|---|
| R-01 | لماذا رجال الفجر؟ (trend fades) | انتشرت حملة رجال الفجر… | done as C-11 | message + follow | made (C-11) |
| R-02 | سلسلة لا تنكسر | ماذا لو فاته يوم؟ هل يخسر كل شيء؟ | streak never resets because of the app; missed days don't erase earned days; why that matters for kids | follow | idea |
| R-03 | الإمام هو المرجع | التطبيق لا يحلّ محلّ الإمام | imam sees the list, approves, rewards; app only counts; human bond stays | message (imams) | idea |
| R-04 | بلا صور، بلا مشاركة، بلا عدّاد عام | لماذا صمّمنا التطبيق بلا صور للأطفال؟ | no photos, no public counter, no sharing → protects children and intentions | follow | idea |
| R-05 | من الحماس إلى العادة | الحماس يبدأ… والعادة تُبنى يومًا بعد يوم | habit building: small daily win → streak → identity «أنا من رجال الفجر» | follow | idea |
| R-06 | يعمل بلا إنترنت | لا إنترنت عند الفجر؟ لا مشكلة | scan works offline, the day shows at once as pending, syncs later and becomes «مؤكَّد» | message | idea |
| R-07 | طفل بلا هاتف؟ | ليس كل طفل يملك هاتفًا | printed QR card; the imam scans it; fairness for all children | message (imams) | idea |
| R-08 | التحديات والجوائز اختيارية | الجائزة ليست الهدف… لكنها تساعد | per-mosque optional challenges: one winner / top N / everyone who completes | message | idea |

## B. Convince + answer doubts (trust series)
| ID | Title | Hook | Beats | Ask | Status |
|---|---|---|---|---|---|
| R-10 ⚖️ | هل الجوائز تفسد النية؟ | «يصلّي من أجل الجائزة… هذا رياء!» هل هذا صحيح؟ | children are trained before they are held accountable (حديث «مروا أولادكم بالصلاة لسبع…» — أبو داود); encouragement is a means, intention grows with age; parents always rewarded children | comment your view | made (C-13) |
| R-11 ⚖️ | التصوير والرياء | هل تصوير الأطفال في المسجد رياء؟ | respect both sides; our answer: we don't photograph children at all; the record is private between child, family, imam | follow | idea |
| R-12 | «مجرد ترند» | يقولون: ترند وسينتهي | agree trends end → that's why a system is needed; streak keeps going after the hype | follow | idea |
| R-13 | «الأطفال يزعجون المصلين» | هل يجب أن يبقى الأطفال في البيت؟ | gentle: children who come regularly learn mosque manners; imam guides; the app rewards consistency not noise | comment | idea |
| R-14 | «التطبيقات تبعد الأطفال عن الروح» | تطبيق للصلاة؟! أليس هذا غريبًا؟ | the app is a notebook, not a screen habit: one scan, then the phone goes back in the pocket | follow | idea |
| R-15 | من يقف خلف المشروع؟ | من نحن؟ ولماذا مجاني؟ | charity, open source, no ads, no selling data; who builds it (owner's words) | message | idea |

## C. Calls for volunteers + progress
| ID | Title | Hook | Beats | Ask | Status |
|---|---|---|---|---|---|
| R-20 | أين وصلنا؟ (تحديث ١) | شهر من العمل… هذا ما أنجزناه | real progress: demo live, apps ready, what's next (pilot mosques) | volunteer / message | idea |
| R-21 | نبحث عن أول ١٠ مساجد | مسجدك يمكن أن يكون الأول | what a pilot mosque gets (free, support), what we need (feedback, 30 days) | message | idea |
| R-22 | كيف تساعدنا؟ (٥ طرق) | لا تحتاج أن تكون مبرمجًا لتساعد | share, introduce an imam, design/translate, code (open source), dua | message | idea |
| R-23 | مطلوب: مصمّم ومترجم | نحتاج يدك | specific roles with small tasks; how to reach us | message | parked (when a role is open) |
| R-24 | شكرًا لأول المتطوعين | (after real volunteers join) | thank by first name with permission; show their contribution | follow | parked |

## D. How to use the app (tutorials)
| ID | Title | Hook | Beats | Ask | Status |
|---|---|---|---|---|---|
| R-30 | الإمام: سجّل مسجدك في دقيقتين | دقيقتان فقط | open link → register → Fajr time automatic → under review → approved | message | idea |
| R-31 | الإمام: اطبع بطاقات الأطفال | بطاقة لكل طفل | print A4 cards, hand them out | — | idea |
| R-32 | الإمام: سجّل الحضور بعد الصلاة | ٣٠ ثانية بعد الصلاة | rotating code / scan cards / manual add; today's list | — | idea |
| R-33 | وليّ الأمر: أضف طفلك | أضف ابنك في دقيقة | add child (first name, father's name, age, country) → first scan links the mosque | — | idea |
| R-34 | ماذا يحدث بلا إنترنت؟ | الإنترنت مقطوع؟ | pending → confirmed; 7-day reminder | — | idea |
| R-35 | الإمام: أنشئ تحدّيًا بجائزة | ٤٠ يومًا من الفجر | create a challenge, choose winners type | — | idea |

## E. Reach / healthy debate (for followers; ask, don't attack)
| ID | Title | Hook | Beats | Ask | Status |
|---|---|---|---|---|---|
| R-40 | جائزة أم لا جائزة؟ | سؤال يختلف عليه الآباء: هل تكافئ طفلك على الصلاة؟ | show both sides fairly (30 s), no verdict, ask viewers to vote in comments | vote in comments | made (C-12, Blender) |
| R-41 | الجائزة للأول أم للجميع؟ | طفل حضر ٤٠ يومًا وآخر ٣٩… من يستحق؟ | dilemma; our app lets each mosque choose | comment | idea |
| R-42 | الترند انتهى؟ | هل انتهت حملة رجال الفجر؟ نعم أم لا؟ | show signs both ways; «it ends only if we let it» | comment + follow | idea |
| R-43 | بكم سنة يبدأ؟ | ٤ سنوات صغير على صلاة الفجر؟ | age debate (our app: ~4–15); gentle, no verdict | comment | idea |
| R-44 | الهاتف في المسجد | هاتف في المسجد؟ هذه مشكلة! | objection → our answer: card scan, phone stays home | comment | idea |
| R-45 | من يوقظ من؟ | من يوقظ الآخر للفجر في بيتكم؟ | light, relatable; kids waking parents | comment + share | idea |

## F. Other support ideas (manager's suggestions)
| ID | Title | Hook | Beats | Ask | Status |
|---|---|---|---|---|---|
| R-50 | ٥ نصائح لإيقاظ طفلك للفجر | طفلك لا يستيقظ للفجر؟ | value content: early sleep, gentle wake, small reward, go together, praise | follow | made (C-14) |
| R-51 | قصة «يوسف» (قصة رمزية) | يوسف لم يكن يحب الاستيقاظ… | fictional animated story (no face): day 1 → day 40 | follow | idea |
| R-52 | يوم مع الإمام | الساعة ٤:٣٠ فجرًا… | imam's morning with the app, 25 s | message | idea |
| R-53 | خلف الكواليس: كيف بنيناه | تطبيق خيري مفتوح المصدر | open source, privacy, built for any country | volunteer | idea |
| R-54 | رمضان / الإجازات | (seasonal) | special challenge idea for the season | message | parked (season) |
| R-55 | أرقام الشهر الأول | (only with real numbers) | mosques, children, total Fajr days | follow | parked (needs data) |

## Recommendation now (2026-12-01)
Next: **R-40 جائزة أم لا جائزة؟** — a fair debate question brings comments and reach while the trend is still alive, and it sets
up R-10 (our answer) as the follow-up reel. Then R-21 (first 10 mosques) to turn new followers into pilots.

## Trend watch
A scheduled task (`rijal-trend-watch`, daily 09:00) writes `marketing/TREND-WATCH.md`. Read its newest entry and the ⚠️ section
before recommending a reel.

## Results
Metricool is connected (brand id 8474416, Asia/Riyadh; Instagram + TikTok `rijal.al.fajr`). Media links: branch `reels-media`
(raw.githubusercontent.com/aymen771180444-ux/rijal-alfajr/reels-media/R-xx.mp4 and R-xx-cover.png); TikTok needs `tiktokData.title`;
mark `isAiGenerated` / `isAigc` true (AI voice): pull each reel's numbers with the Metricool tools
into the Published log before recommending the next reel.

## Published log
| Reel | Task | Date | Platform | Link | Views | Likes | Comments | Shares | Saves | Follows | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| R-01 | C-11 | 2026-12-01 10:00 (scheduled) | Instagram + TikTok | Metricool post 448677036 | | | | | | | first test of auto-publish |
| R-40 | C-12 | 2026-12-03 10:00 (scheduled) | Instagram + TikTok | Metricool post 448677165 | | | | | | | pinned comment promises the scholars' view next → R-10 ⚖️ |
| R-10 | C-13 | (owner publishes manually; suggested Sat 2026-12-05 10:00) | Instagram + TikTok | | | | | | | | scholar-reviewed, no name |
| R-50 | C-14 | (owner publishes manually; suggested Mon 2026-12-07) | Instagram + TikTok | | | | | | | | value reel: save/share |
