// R-50 «٥ نصائح لإيقاظ طفلك للفجر» — value reel (C-14).
import { loadFont } from '@remotion/fonts';
import type { ReactNode } from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { lerp, pop, ramp, sceneOpacity } from './anim';
import { Child, Flame, Mosque, Sky, Stars } from './art';
import { ARABIC_FAMILY, C, FONT, arNum } from './theme';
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
  <div style={{ position: 'absolute', top, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>{children}</div>
);

/** Tip header: gold number badge + title. */
const TipHeader = ({ t, at, n, title }: { t: number; at: number; n: number; title: string }) => {
  const k = pop(t, at, 0.5);
  return (
    <div dir="rtl" style={{ position: 'absolute', top: 260, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 }}>
      <div
        style={{
          width: 150,
          height: 150,
          borderRadius: 75,
          background: `linear-gradient(180deg, ${C.gold2}, ${C.gold})`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: FONT,
          fontSize: 96,
          fontWeight: 700,
          color: C.night,
          boxShadow: '0 0 60px rgba(242,193,78,0.55)',
          scale: `${0.5 + 0.5 * k}`,
          opacity: ramp(t, at, at + 0.2),
        }}
      >
        {arNum(n)}
      </div>
      <div style={{ fontFamily: FONT, fontSize: 88, fontWeight: 700, color: C.white, opacity: ramp(t, at + 0.15, at + 0.5), textShadow: '0 6px 30px rgba(0,0,0,0.4)' }}>{title}</div>
    </div>
  );
};

/** Five progress dots at the top, the current tip highlighted. */
const Dots = ({ current }: { current: number }) => (
  <div dir="rtl" style={{ position: 'absolute', top: 170, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 18 }}>
    {[1, 2, 3, 4, 5].map((i) => (
      <div key={i} style={{ width: i === current ? 56 : 20, height: 20, borderRadius: 10, background: i <= current ? C.gold : 'rgba(255,255,255,0.22)' }} />
    ))}
  </div>
);

const SleepingChild = ({ t }: { t: number }) => (
  <svg width={620} height={360} viewBox="0 0 620 360">
    <rect x="40" y="200" width="540" height="90" rx="24" fill="#2b4a7e" />
    <rect x="40" y="280" width="30" height="70" rx="8" fill="#1d3a66" />
    <rect x="550" y="280" width="30" height="70" rx="8" fill="#1d3a66" />
    <rect x="70" y="150" width="140" height="70" rx="30" fill="#e3edff" />
    <circle cx="150" cy="160" r="48" fill={C.skin} />
    <path d="M110 150 C110 115 190 115 190 150 Z" fill="#fff" />
    <path d="M180 170 C260 120 520 130 560 200 L560 230 L180 230 Z" fill={C.gold} opacity={0.95} />
    {[0, 1, 2].map((i) => (
      <text key={i} x={260 + i * 60} y={110 - i * 40 - ((t * 30) % 20)} fontSize={50 - i * 8} fill="#fff" opacity={0.5 + 0.5 * Math.sin(t * 2 + i)} fontFamily="Inter Latin">
        z
      </text>
    ))}
  </svg>
);

const PhoneOff = ({ off }: { off: number }) => (
  <svg width={360} height={560} viewBox="0 0 360 560">
    <rect x="40" y="20" width="280" height="520" rx="46" fill="#0b1426" stroke="#3a4f78" strokeWidth="8" />
    <rect x="62" y="60" width="236" height="440" rx="24" fill={`rgba(120,170,255,${0.85 * (1 - off)})`} />
    {[0, 1, 2, 3].map((i) => (
      <rect key={i} x="88" y={100 + i * 90} width="184" height="56" rx="14" fill={`rgba(255,255,255,${0.5 * (1 - off)})`} />
    ))}
    <g opacity={off}>
      <path d="M210 230 a70 70 0 1 0 50 120 a60 60 0 1 1 -50 -120 Z" fill={C.gold2} />
    </g>
  </svg>
);

const BookStars = ({ t }: { t: number }) => (
  <svg width={620} height={460} viewBox="0 0 620 460">
    <path d="M310 400 L40 360 L40 100 L310 130 Z" fill="#fbf3df" stroke="#c8902e" strokeWidth="6" />
    <path d="M310 400 L580 360 L580 100 L310 130 Z" fill="#f1e2bd" stroke="#c8902e" strokeWidth="6" />
    {[0, 1, 2, 3].map((i) => (
      <g key={i}>
        <line x1="80" x2="280" y1={175 + i * 50} y2={185 + i * 50} stroke="#c8a76a" strokeWidth="8" strokeLinecap="round" />
        <line x1="340" x2="540" y1={185 + i * 50} y2={175 + i * 50} stroke="#c8a76a" strokeWidth="8" strokeLinecap="round" />
      </g>
    ))}
    {[
      [120, 50],
      [310, 30],
      [500, 60],
    ].map(([x, y], i) => (
      <path
        key={i}
        d={`M${x} ${y - 26}L${x + 7} ${y - 7}L${x + 26} ${y}L${x + 7} ${y + 7}L${x} ${y + 26}L${x - 7} ${y + 7}L${x - 26} ${y}L${x - 7} ${y - 7}Z`}
        fill={C.gold2}
        opacity={0.5 + 0.5 * Math.sin(t * 3 + i * 2)}
      />
    ))}
  </svg>
);

const SoftLamp = ({ t, waves }: { t: number; waves: number }) => (
  <svg width={620} height={480} viewBox="0 0 620 480">
    <circle cx="200" cy="200" r={150} fill={C.gold} opacity={0.18 + 0.05 * Math.sin(t * 2)} />
    <path d="M140 120 L260 120 L290 230 L110 230 Z" fill={C.gold2} />
    <rect x="192" y="230" width="16" height="170" fill="#c8902e" />
    <ellipse cx="200" cy="410" rx="90" ry="18" fill="#c8902e" />
    <g opacity={waves}>
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M${400 + i * 50} ${160 - i * 20} Q${440 + i * 60} 230 ${400 + i * 50} ${300 + i * 20}`} stroke="#fff" strokeWidth="10" fill="none" strokeLinecap="round" opacity={0.35 + 0.4 * Math.sin(t * 4 - i)} />
      ))}
    </g>
  </svg>
);

export const Reel = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const S = SCENES;
  const show = (s: { from: number; to: number }) => t >= s.from - 0.3 && t <= s.to + 0.3;
  const op = (s: { from: number; to: number }) => sceneOpacity(t, s.from, s.to);
  const tip = t < S.t1.from ? 0 : t < S.t2.from ? 1 : t < S.t3.from ? 2 : t < S.t4.from ? 3 : t < S.t5.from ? 4 : 5;

  return (
    <AbsoluteFill style={{ backgroundColor: C.night }}>
      <Sky dawn={lerp(0.05, 0.85, ramp(t, 0, 36, (x) => x))} />
      <Stars t={t} opacity={1 - ramp(t, 14, 26)} />
      {tip > 0 && t < S.outro.from && <Dots current={tip} />}

      {show(S.intro) && (
        <AbsoluteFill style={{ opacity: op(S.intro) }}>
          <Title t={t} at={0.15} text="طفلك لا يستيقظ للفجر؟" top={300} />
          <Center top={760}>
            <SleepingChild t={t} />
          </Center>
          <PopIn t={t} at={BEATS.five} style={{ top: 560, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
            <Pill gold big>٥ نصائح</Pill>
          </PopIn>
        </AbsoluteFill>
      )}

      {show(S.t1) && (
        <AbsoluteFill style={{ opacity: op(S.t1) }}>
          <TipHeader t={t} at={S.t1.from + 0.1} n={1} title="النوم مبكرًا" />
          <Center top={700}>
            <PhoneOff off={ramp(t, BEATS.screensOff + 0.3, BEATS.screensOff + 1.2)} />
          </Center>
        </AbsoluteFill>
      )}

      {show(S.t2) && (
        <AbsoluteFill style={{ opacity: op(S.t2) }}>
          <TipHeader t={t} at={S.t2.from + 0.1} n={2} title="ذكّره قبل النوم" />
          <Center top={720}>
            <BookStars t={t} />
          </Center>
          <div dir="rtl" style={{ position: 'absolute', top: 1220, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 22 }}>
            <div style={{ opacity: ramp(t, BEATS.reward, BEATS.reward + 0.3), scale: `${0.7 + 0.3 * pop(t, BEATS.reward, 0.45)}` }}>
              <Pill>بأجر الفجر</Pill>
            </div>
            <div style={{ opacity: ramp(t, BEATS.adhkar, BEATS.adhkar + 0.3), scale: `${0.7 + 0.3 * pop(t, BEATS.adhkar, 0.45)}` }}>
              <Pill>أذكار النوم</Pill>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {show(S.t3) && (
        <AbsoluteFill style={{ opacity: op(S.t3) }}>
          <TipHeader t={t} at={S.t3.from + 0.1} n={3} title="أيقظه بلطف" />
          <Center top={720}>
            <SoftLamp t={t} waves={ramp(t, BEATS.softVoice, BEATS.softVoice + 0.5)} />
          </Center>
          <div dir="rtl" style={{ position: 'absolute', top: 1230, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 18 }}>
            {[
              ['صوت هادئ', BEATS.softVoice],
              ['ضوء خافت', BEATS.softVoice + 1.1],
              ['باسمه', BEATS.name],
            ].map(([label, at]) => (
              <div key={label as string} style={{ opacity: ramp(t, at as number, (at as number) + 0.3), scale: `${0.7 + 0.3 * pop(t, at as number, 0.45)}` }}>
                <Pill>{label}</Pill>
              </div>
            ))}
          </div>
        </AbsoluteFill>
      )}

      {show(S.t4) && (
        <AbsoluteFill style={{ opacity: op(S.t4) }}>
          <TipHeader t={t} at={S.t4.from + 0.1} n={4} title="اذهبا معًا" />
          <div style={{ position: 'absolute', inset: 0, opacity: 0.9 }}>
            <Mosque top={600} lit={0.9} />
          </div>
          {(() => {
            const p = ramp(t, S.t4.from + 0.2, S.t4.to - 0.2, (x) => x);
            const x = lerp(1000, 640, p);
            return (
              <>
                <Child x={x} y={1350} scale={1.25} step={t * 8} />
                <Child x={x + 110} y={1350} scale={0.8} step={t * 8 + 1} />
              </>
            );
          })()}
          <PopIn t={t} at={BEATS.example} style={{ top: 590, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
            <Pill gold>القدوة أقوى من الكلام</Pill>
          </PopIn>
        </AbsoluteFill>
      )}

      {show(S.t5) && (
        <AbsoluteFill style={{ opacity: op(S.t5) }}>
          <TipHeader t={t} at={S.t5.from + 0.1} n={5} title="شجّعه بعد الصلاة" />
          <Center top={700}>
            <div style={{ scale: `${1 + 0.05 * Math.sin(t * 6)}` }}>
              <Flame size={200} t={t} />
            </div>
            <div style={{ fontFamily: FONT, fontSize: 170, fontWeight: 700, color: C.gold2, lineHeight: 1, marginTop: 6 }}>
              {arNum(t >= BEATS.newDay + 0.6 ? 8 : 7)}
            </div>
            <div
              dir="rtl"
              style={{ fontFamily: FONT, fontSize: 48, fontWeight: 700, color: C.green, opacity: ramp(t, BEATS.newDay + 0.6, BEATS.newDay + 0.9), marginTop: 8 }}
            >
              +١ يوم جديد
            </div>
          </Center>
          <div dir="rtl" style={{ position: 'absolute', top: 1260, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 22 }}>
            <div style={{ opacity: ramp(t, BEATS.praise, BEATS.praise + 0.3) }}>
              <Pill>كلمة ثناء</Pill>
            </div>
            <div style={{ opacity: ramp(t, BEATS.praise + 1.2, BEATS.praise + 1.5) }}>
              <Pill>إفطار يحبّه</Pill>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {show(S.outro) && (
        <AbsoluteFill style={{ opacity: op(S.outro) }}>
          <Title t={t} at={S.outro.from + 0.05} text="احفظ المقطع 🤍" top={380} />
          <PopIn t={t} at={BEATS.share} style={{ top: 700, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
            <Pill gold big>شاركه مع أبٍ يحتاجه</Pill>
          </PopIn>
          <PopIn t={t} at={BEATS.follow} style={{ top: 880, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
            <Pill big>تابعنا</Pill>
            <div style={{ fontFamily: FONT, fontSize: 52, fontWeight: 600, color: C.gold2, direction: 'ltr' }}>@rijal.al.fajr</div>
          </PopIn>
        </AbsoluteFill>
      )}

      <Subtitles t={t} />

      <Sequence from={Math.round(VO_START * fps)} layout="none">
        <Audio src={staticFile('voiceover.mp3')} />
      </Sequence>
      <Sfx at={0} name="breeze" volume={0.25} />
      <Sfx at={BEATS.five} name="pop" volume={0.25} />
      {[S.t1.from, S.t2.from, S.t3.from, S.t4.from, S.t5.from].map((a) => (
        <Sfx key={a} at={a} name="whoosh" volume={0.2} />
      ))}
      <Sfx at={BEATS.screensOff + 0.3} name="down" volume={0.2} />
      <Sfx at={BEATS.reward} name="tick" volume={0.2} />
      <Sfx at={BEATS.adhkar} name="tick" volume={0.2} />
      <Sfx at={BEATS.softVoice} name="chime" volume={0.12} />
      <Sfx at={BEATS.example} name="pop" volume={0.22} />
      <Sfx at={BEATS.newDay + 0.6} name="chime" volume={0.22} />
      <Sfx at={BEATS.share} name="pop" volume={0.25} />
      <Sfx at={BEATS.follow} name="pop" volume={0.25} />
    </AbsoluteFill>
  );
};
