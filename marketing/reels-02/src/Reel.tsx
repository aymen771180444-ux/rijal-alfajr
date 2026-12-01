// R-40 «جائزة أم لا جائزة؟»: Blender renders the 3D scale (transparent PNG frames); this layer adds the
// dawn sky, Arabic titles, side labels, subtitles, voice and sound effects.
import { loadFont } from '@remotion/fonts';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { pop, ramp } from './anim';
import { ARABIC_FAMILY, C, FONT } from './theme';
import { BEATS, FRAME_COUNT, TOTAL_SECONDS, VO_START } from './timing';
import { Pill, Subtitles } from './ui';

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

const Sky = ({ t }: { t: number }) => {
  const k = ramp(t, 0, TOTAL_SECONDS, (x) => x); // slowly brightens towards dawn
  const mix = (a: number[], b: number[]) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(',')})`;
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, ${mix([8, 20, 44], [16, 40, 80])} 0%, ${mix([20, 40, 80], [58, 74, 128])} 55%, ${mix(
          [60, 60, 90],
          [222, 160, 92],
        )} 100%)`,
      }}
    />
  );
};

const Heading = ({ t, from, to, text, size = 92, top = 230 }: { t: number; from: number; to: number; text: string; size?: number; top?: number }) => {
  const o = Math.min(ramp(t, from, from + 0.4), 1 - ramp(t, to - 0.3, to));
  if (o <= 0) return null;
  return (
    <div
      dir="rtl"
      lang="ar"
      style={{
        position: 'absolute',
        top,
        left: 60,
        right: 60,
        textAlign: 'center',
        fontFamily: FONT,
        fontSize: size,
        fontWeight: 700,
        color: C.white,
        lineHeight: 1.2,
        opacity: o,
        translate: `0px ${(1 - ramp(t, from, from + 0.6)) * 30}px`,
        textShadow: '0 6px 30px rgba(0,0,0,0.45)',
      }}
    >
      {text}
    </div>
  );
};

/** Side labels: «نعم» over the gift (right pan), «لا» over the lantern (left pan). */
const SideLabel = ({ t, at, side, title, line, active }: { t: number; at: number; side: 'right' | 'left'; title: string; line: string; active: boolean }) => {
  const k = pop(t, at, 0.5);
  const o = ramp(t, at, at + 0.25) * (1 - ramp(t, BEATS.between - 0.2, BEATS.between + 0.2));
  if (o <= 0) return null;
  return (
    <div
      dir="rtl"
      lang="ar"
      style={{
        position: 'absolute',
        top: 520,
        [side]: 50,
        width: 430,
        opacity: o * (active ? 1 : 0.45),
        scale: `${0.7 + 0.3 * k}`,
        fontFamily: FONT,
        textAlign: 'center',
        padding: '22px 26px',
        borderRadius: 34,
        background: active ? 'rgba(242,193,78,0.18)' : 'rgba(255,255,255,0.08)',
        border: `3px solid ${active ? C.gold : 'rgba(255,255,255,0.2)'}`,
      }}
    >
      <div style={{ fontSize: 66, fontWeight: 700, color: active ? C.gold2 : C.white }}>{title}</div>
      <div style={{ fontSize: 34, fontWeight: 500, color: C.label2, marginTop: 4 }}>{line}</div>
    </div>
  );
};

export const Reel = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const n = Math.min(FRAME_COUNT, frame + 1);
  const q = pop(t, BEATS.ask + 0.2, 0.8);

  return (
    <AbsoluteFill style={{ backgroundColor: C.night }}>
      <Sky t={t} />
      {/* 3D scale from Blender, nudged down to leave room for titles */}
      <Img
        src={staticFile(`frames/f-${String(n).padStart(4, '0')}.png`)}
        style={{ position: 'absolute', left: 0, top: 120, width: 1080, height: 1920 }}
      />

      <Heading t={t} from={BEATS.question} to={BEATS.yes} text="جائزة أم لا جائزة؟" size={104} />
      <SideLabel t={t} at={BEATS.yes} side="right" title="نعم" line="الجائزة تشجّعه" active={t < BEATS.no} />
      <SideLabel t={t} at={BEATS.no} side="left" title="لا" line="نخاف على نيّته" active={t >= BEATS.no} />
      <Heading t={t} from={BEATS.between} to={BEATS.ask} text="وبين الرأيين…" size={84} />
      <Heading t={t} from={BEATS.ask} to={TOTAL_SECONDS + 1} text="وأنت، مع أيّ فريق؟" size={96} />

      {/* glowing question mark above the scale */}
      <div
        style={{
          position: 'absolute',
          top: 360,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontFamily: FONT,
          fontSize: 230,
          fontWeight: 700,
          color: C.gold2,
          opacity: ramp(t, BEATS.ask + 0.2, BEATS.ask + 0.6) * (1 - ramp(t, BEATS.comment - 0.2, BEATS.comment + 0.2)),
          scale: `${0.5 + 0.5 * q}`,
          textShadow: '0 0 60px rgba(242,193,78,0.9), 0 0 120px rgba(242,193,78,0.5)',
        }}
      >
        ؟
      </div>

      {/* vote prompt */}
      <div
        dir="rtl"
        style={{
          position: 'absolute',
          top: 400,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          gap: 24,
          opacity: ramp(t, BEATS.comment, BEATS.comment + 0.25),
          scale: `${0.7 + 0.3 * pop(t, BEATS.comment, 0.5)}`,
        }}
      >
        <Pill gold>اكتب: جائزة</Pill>
        <Pill>اكتب: بلا جائزة</Pill>
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: 300,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontFamily: FONT,
          fontSize: 50,
          fontWeight: 600,
          color: C.gold2,
          direction: 'ltr',
          opacity: ramp(t, BEATS.follow, BEATS.follow + 0.3),
        }}
      >
        @rijal.al.fajr
      </div>

      <Subtitles t={t} />

      <Sequence from={Math.round(VO_START * fps)} layout="none">
        <Audio src={staticFile('voiceover.mp3')} />
      </Sequence>
      <Sfx at={0} name="breeze" volume={0.3} />
      <Sfx at={BEATS.giftLand - 0.05} name="thud" volume={0.45} />
      <Sfx at={BEATS.lanternLand - 0.05} name="thud" volume={0.45} />
      <Sfx at={BEATS.giftGone} name="whoosh" volume={0.25} />
      <Sfx at={BEATS.stop} name="down" volume={0.3} />
      <Sfx at={BEATS.relight} name="chime" volume={0.22} />
      <Sfx at={BEATS.ask + 0.2} name="chime" volume={0.2} />
      <Sfx at={BEATS.comment} name="pop" volume={0.3} />
      <Sfx at={BEATS.follow} name="pop" volume={0.25} />
    </AbsoluteFill>
  );
};
