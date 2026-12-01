// R-10 «هل الجوائز تفسد النية؟» — calm answer to R-40 with two sourced texts (scholar-reviewed script, C-13).
import { loadFont } from '@remotion/fonts';
import type { ReactNode } from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { lerp, pop, ramp, sceneOpacity } from './anim';
import { Flame, Logo, Mosque, Sky, Stars } from './art';
import { ARABIC_FAMILY, C, FONT } from './theme';
import { BEATS, SCENES, VO_START } from './timing';
import { Pill, PopIn, Subtitles, Title } from './ui';

loadFont({ family: ARABIC_FAMILY, url: staticFile('ibm-plex-sans-arabic-arabic-500-normal.woff2'), weight: '500' });
loadFont({ family: ARABIC_FAMILY, url: staticFile('ibm-plex-sans-arabic-arabic-600-normal.woff2'), weight: '600' });
loadFont({ family: ARABIC_FAMILY, url: staticFile('ibm-plex-sans-arabic-arabic-700-normal.woff2'), weight: '700' });
loadFont({ family: 'Inter Latin', url: staticFile('inter-latin-wght-normal.woff2'), weight: '400 700' });

const Sfx = ({ at, name, volume = 0.3 }: { at: number; name: string; volume?: number }) => {
  const { fps } = useVideoConfig();
  return (
    <Sequence from={Math.round(at * fps)} layout="none">
      <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
    </Sequence>
  );
};

const Center = ({ top, children }: { top: number; children: ReactNode }) => (
  <div style={{ position: 'absolute', top, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    {children}
  </div>
);

/** Parchment card for a hadith with its source underneath. */
const HadithCard = ({ t, at, intro, text, source, top = 560 }: { t: number; at: number; intro: string; text: string; source: string; top?: number }) => {
  const k = ramp(t, at, at + 0.6);
  return (
    <div
      dir="rtl"
      lang="ar"
      style={{
        position: 'absolute',
        top,
        left: 90,
        right: 90,
        padding: '56px 56px 44px',
        borderRadius: 44,
        background: 'linear-gradient(180deg, #fbf3df, #f1e2bd)',
        boxShadow: '0 30px 90px rgba(0,0,0,0.45), inset 0 0 0 3px rgba(200,144,46,0.5)',
        fontFamily: FONT,
        color: '#3a2a12',
        textAlign: 'center',
        opacity: k,
        translate: `0px ${(1 - k) * 60}px`,
      }}
    >
      <div style={{ fontSize: 40, fontWeight: 600, color: '#8a5a1a' }}>{intro}</div>
      <div style={{ fontSize: 62, fontWeight: 700, lineHeight: 1.55, marginTop: 18, whiteSpace: 'pre-line' }}>{text}</div>
      <div style={{ width: 120, height: 4, borderRadius: 2, background: '#c8902e', margin: '30px auto 20px' }} />
      <div style={{ fontSize: 36, fontWeight: 600, color: '#8a5a1a' }}>{source}</div>
    </div>
  );
};

/** Simple 2D balance scale with a glowing gift on the right pan (links back to R-40). */
const MiniScale = ({ t }: { t: number }) => {
  const tilt = 8 + Math.sin(t * 1.6) * 2;
  return (
    <svg width={620} height={520} viewBox="0 0 620 520">
      <rect x="300" y="90" width="20" height="360" rx="8" fill={C.gold} />
      <ellipse cx="310" cy="460" rx="130" ry="26" fill="#c8902e" />
      <circle cx="310" cy="86" r="20" fill={C.gold2} />
      <g transform={`rotate(${tilt} 310 110)`}>
        <rect x="90" y="102" width="440" height="16" rx="8" fill={C.gold} />
        <g>
          <line x1="100" y1="110" x2="60" y2="260" stroke="#c8902e" strokeWidth="4" />
          <line x1="100" y1="110" x2="140" y2="260" stroke="#c8902e" strokeWidth="4" />
          <ellipse cx="100" cy="262" rx="70" ry="14" fill={C.gold} />
        </g>
        <g>
          <line x1="520" y1="110" x2="480" y2="260" stroke="#c8902e" strokeWidth="4" />
          <line x1="520" y1="110" x2="560" y2="260" stroke="#c8902e" strokeWidth="4" />
          <ellipse cx="520" cy="262" rx="70" ry="14" fill={C.gold} />
          <rect x="488" y="198" width="64" height="58" rx="8" fill="#f2734e" />
          <rect x="514" y="198" width="12" height="58" fill={C.gold} />
          <rect x="484" y="192" width="72" height="14" rx="5" fill="#f2734e" />
          <circle cx="520" cy="226" r="70" fill={C.gold} opacity={0.12 + 0.08 * Math.sin(t * 4)} />
        </g>
      </g>
    </svg>
  );
};

const Book = ({ open }: { open: number }) => (
  <svg width={640} height={420} viewBox="0 0 640 420">
    <path d={`M320 380 L${320 - 280 * open} ${370 - 30 * open} L${320 - 280 * open} ${60 - 20 * open} L320 70 Z`} fill="#fbf3df" stroke="#c8902e" strokeWidth="6" />
    <path d={`M320 380 L${320 + 280 * open} ${370 - 30 * open} L${320 + 280 * open} ${60 - 20 * open} L320 70 Z`} fill="#f1e2bd" stroke="#c8902e" strokeWidth="6" />
    {[0, 1, 2, 3].map((i) => (
      <g key={i} opacity={open}>
        <line x1={80} x2={290} y1={130 + i * 55} y2={140 + i * 55} stroke="#c8a76a" strokeWidth="8" strokeLinecap="round" />
        <line x1={350} x2={560} y1={140 + i * 55} y2={130 + i * 55} stroke="#c8a76a" strokeWidth="8" strokeLinecap="round" />
      </g>
    ))}
    <rect x="312" y="66" width="16" height="320" rx="6" fill="#c8902e" />
  </svg>
);

const YarnToy = ({ t }: { t: number }) => (
  <svg width={220} height={220} viewBox="0 0 100 100" style={{ rotate: `${Math.sin(t * 2) * 8}deg` }}>
    <circle cx="50" cy="50" r="38" fill="#f2734e" />
    {[-18, -6, 6, 18].map((d) => (
      <path key={d} d={`M${20} ${50 + d} Q50 ${30 + d} 80 ${50 + d}`} stroke="#ffb38a" strokeWidth="4" fill="none" />
    ))}
    <path d="M80 70 Q95 85 88 96" stroke="#f2734e" strokeWidth="4" fill="none" />
  </svg>
);

/** Seedling that grows into a small tree (habit → intention). */
const Plant = ({ g }: { g: number }) => {
  const h = lerp(40, 330, g);
  return (
    <svg width={600} height={600} viewBox="0 -80 600 600">
      <ellipse cx="300" cy="490" rx="170" ry="26" fill="#3b2a1a" />
      <rect x="292" y={480 - h} width="16" height={h} rx="8" fill="#8a5a2a" />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const appear = ramp(g, i * 0.13, i * 0.13 + 0.25);
        const side = i % 2 === 0 ? -1 : 1;
        const y = 470 - (i + 1) * (h / 7);
        return (
          <ellipse
            key={i}
            cx={300 + side * 60 * appear}
            cy={y}
            rx={70 * appear}
            ry={30 * appear}
            fill={i % 3 === 0 ? '#2fbf5b' : '#7ee89a'}
            transform={`rotate(${side * -25} ${300 + side * 60 * appear} ${y})`}
          />
        );
      })}
      <circle cx="300" cy={480 - h - 30} r={90 * ramp(g, 0.6, 1)} fill="#2fbf5b" opacity={0.95} />
      <circle cx="300" cy={480 - h - 30} r={150 * ramp(g, 0.7, 1)} fill={C.gold} opacity={0.08} />
    </svg>
  );
};

const Chip = ({ t, at, children }: { t: number; at: number; children: ReactNode }) => (
  <div style={{ opacity: ramp(t, at, at + 0.3), scale: `${0.7 + 0.3 * pop(t, at, 0.45)}` }}>
    <Pill>{children}</Pill>
  </div>
);

export const Reel = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const S = SCENES;
  const show = (s: { from: number; to: number }) => t >= s.from - 0.3 && t <= s.to + 0.3;
  const op = (s: { from: number; to: number }) => sceneOpacity(t, s.from, s.to);

  return (
    <AbsoluteFill style={{ backgroundColor: C.night }}>
      <Sky dawn={lerp(0.15, 0.85, ramp(t, 0, 40, (x) => x))} />
      <Stars t={t} opacity={1 - ramp(t, 8, 30)} />
      <div style={{ position: 'absolute', inset: 0, opacity: 0.45 }}>
        <Mosque top={1360} lit={ramp(t, 20, 40)} />
      </div>

      {show(S.doubt) && (
        <AbsoluteFill style={{ opacity: op(S.doubt) }}>
          <Title t={t} at={0.1} text="يصلّي من أجل الجائزة…" top={260} />
          <Center top={760}>
            <MiniScale t={t} />
          </Center>
          <PopIn t={t} at={BEATS.riya} style={{ top: 560, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
            <div style={{ fontFamily: FONT, fontSize: 120, fontWeight: 700, color: '#ff8a7a', rotate: '-6deg', textShadow: '0 8px 30px rgba(0,0,0,0.4)' }}>رياء؟</div>
          </PopIn>
        </AbsoluteFill>
      )}

      {show(S.book) && (
        <AbsoluteFill style={{ opacity: op(S.book) }}>
          <Title t={t} at={S.book.from + 0.1} text="فلنرجع إلى السنّة" top={300} />
          <Center top={700}>
            <Book open={ramp(t, S.book.from + 0.2, S.book.from + 1.6)} />
          </Center>
        </AbsoluteFill>
      )}

      {show(S.hadith1) && (
        <AbsoluteFill style={{ opacity: op(S.hadith1) }}>
          <HadithCard
            t={t}
            at={S.hadith1.from + 0.1}
            intro="قال النبيُّ ﷺ"
            text={'«مُرُوا أولادَكم بالصلاةِ\nوهم أبناءُ سبعِ سنين»'}
            source="رواه أبو داود (٤٩٥)"
          />
        </AbsoluteFill>
      )}

      {show(S.teach) && (
        <AbsoluteFill style={{ opacity: op(S.teach) }}>
          <Title t={t} at={S.teach.from + 0.1} text="التعليمُ يبدأ قبل البلوغ" top={330} />
          <div dir="rtl" style={{ position: 'absolute', top: 720, left: 0, right: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 22 }}>
            <Chip t={t} at={BEATS.teach1}>يُعلَّم</Chip>
            <div style={{ color: C.gold, fontSize: 60, opacity: ramp(t, BEATS.teach2 - 0.2, BEATS.teach2) }}>←</div>
            <Chip t={t} at={BEATS.teach2}>يُدرَّب</Chip>
            <div style={{ color: C.gold, fontSize: 60, opacity: ramp(t, BEATS.teach3 - 0.2, BEATS.teach3) }}>←</div>
            <Chip t={t} at={BEATS.teach3}>يُكلَّف</Chip>
          </div>
        </AbsoluteFill>
      )}

      {show(S.hadith2) && (
        <AbsoluteFill style={{ opacity: op(S.hadith2) }}>
          <HadithCard
            t={t}
            at={S.hadith2.from + 0.1}
            intro="عن الرُّبيِّع بنت معوّذ في صيام عاشوراء"
            text={'«ونُصوِّمُ صبيانَنا، ونجعلُ لهم\nاللُّعبةَ من العِهن»'}
            source="رواه البخاري (١٩٦٠) ومسلم (١١٣٦)"
            top={440}
          />
          <PopIn t={t} at={BEATS.toy} style={{ top: 1080, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
            <YarnToy t={t} />
          </PopIn>
        </AbsoluteFill>
      )}

      {show(S.verdict) && (
        <AbsoluteFill style={{ opacity: op(S.verdict) }}>
          <Center top={560}>
            <div dir="rtl" style={{ fontFamily: FONT, fontSize: 120, fontWeight: 700, color: C.gold2, opacity: ramp(t, S.verdict.from, S.verdict.from + 0.4) }}>
              تشجيعٌ…
            </div>
            <div
              dir="rtl"
              style={{
                fontFamily: FONT,
                fontSize: 104,
                fontWeight: 700,
                color: C.white,
                marginTop: 30,
                opacity: ramp(t, BEATS.noRiya, BEATS.noRiya + 0.3),
                scale: `${0.7 + 0.3 * pop(t, BEATS.noRiya, 0.5)}`,
              }}
            >
              لا رياء
            </div>
          </Center>
        </AbsoluteFill>
      )}

      {show(S.grow) && (
        <AbsoluteFill style={{ opacity: op(S.grow) }}>
          <Center top={560}>
            <Plant g={ramp(t, S.grow.from + 0.2, BEATS.forAllah + 1, (x) => x)} />
          </Center>
          <div dir="rtl" style={{ position: 'absolute', top: 300, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 22 }}>
            <Chip t={t} at={S.grow.from + 0.2}>العادة</Chip>
            <Chip t={t} at={BEATS.intention}>النيّة</Chip>
          </div>
          <PopIn t={t} at={BEATS.forAllah} style={{ top: 470, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
            <div dir="rtl" style={{ fontFamily: FONT, fontSize: 84, fontWeight: 700, color: C.gold2, textShadow: '0 0 40px rgba(242,193,78,0.6)' }}>
              والصلاةُ لله
            </div>
          </PopIn>
        </AbsoluteFill>
      )}

      {show(S.app) && (
        <AbsoluteFill style={{ opacity: op(S.app) }}>
          <Center top={330}>
            <Logo size={240} />
            <div dir="rtl" style={{ fontFamily: FONT, fontSize: 88, fontWeight: 700, color: C.white, marginTop: 30 }}>
              رجال الفجر
            </div>
          </Center>
          <PopIn t={t} at={BEATS.optional} style={{ top: 830, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
            <Pill>الجوائز اختيارية</Pill>
          </PopIn>
          <PopIn t={t} at={BEATS.love} style={{ top: 990, left: 0, right: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16 }}>
            <Pill gold big>
              الأساسُ حبُّ الصلاة
            </Pill>
          </PopIn>
        </AbsoluteFill>
      )}

      {show(S.ask) && (
        <AbsoluteFill style={{ opacity: op(S.ask) }}>
          <Title t={t} at={S.ask.from + 0.1} text="ما رأيك؟" top={420} />
          <PopIn t={t} at={BEATS.comment} style={{ top: 720, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
            <Pill gold big>اكتب لنا في التعليقات</Pill>
          </PopIn>
          <PopIn t={t} at={BEATS.follow} style={{ top: 900, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
            <Pill big>تابعنا</Pill>
            <div style={{ fontFamily: FONT, fontSize: 52, fontWeight: 600, color: C.gold2, direction: 'ltr' }}>@rijal.al.fajr</div>
          </PopIn>
          <div style={{ position: 'absolute', top: 1180, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: ramp(t, BEATS.follow, BEATS.follow + 0.4) }}>
            <Flame size={90} t={t} />
          </div>
        </AbsoluteFill>
      )}

      <Subtitles t={t} />

      <Sequence from={Math.round(VO_START * fps)} layout="none">
        <Audio src={staticFile('voiceover.mp3')} />
      </Sequence>
      <Sfx at={0} name="breeze" volume={0.28} />
      <Sfx at={BEATS.riya} name="pop" volume={0.25} />
      <Sfx at={S.book.from} name="whoosh" volume={0.22} />
      <Sfx at={S.hadith1.from} name="chime" volume={0.16} />
      <Sfx at={BEATS.teach1} name="tick" volume={0.2} />
      <Sfx at={BEATS.teach2} name="tick" volume={0.2} />
      <Sfx at={BEATS.teach3} name="tick" volume={0.2} />
      <Sfx at={S.hadith2.from} name="whoosh" volume={0.2} />
      <Sfx at={BEATS.toy} name="pop" volume={0.22} />
      <Sfx at={BEATS.noRiya} name="chime" volume={0.2} />
      <Sfx at={S.grow.from} name="breeze" volume={0.2} />
      <Sfx at={BEATS.forAllah} name="chime" volume={0.18} />
      <Sfx at={BEATS.optional} name="pop" volume={0.22} />
      <Sfx at={BEATS.love} name="pop" volume={0.25} />
      <Sfx at={BEATS.comment} name="pop" volume={0.25} />
      <Sfx at={BEATS.follow} name="pop" volume={0.25} />
    </AbsoluteFill>
  );
};
