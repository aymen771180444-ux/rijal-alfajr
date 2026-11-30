import { loadFont } from '@remotion/fonts';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { lerp, ramp, sceneOpacity } from './anim';
import { Sky, Stars } from './art';
import { App } from './scenes/App';
import { Cta } from './scenes/Cta';
import { Dawn } from './scenes/Dawn';
import { Imam } from './scenes/Imam';
import { Trend } from './scenes/Trend';
import { ARABIC_FAMILY } from './theme';
import { BEATS, SCENES, VO_START } from './timing';
import { Subtitles } from './ui';

loadFont({ family: ARABIC_FAMILY, url: staticFile('ibm-plex-sans-arabic-arabic-500-normal.woff2'), weight: '500' });
loadFont({ family: ARABIC_FAMILY, url: staticFile('ibm-plex-sans-arabic-arabic-700-normal.woff2'), weight: '700' });
loadFont({ family: ARABIC_FAMILY, url: staticFile('ibm-plex-sans-arabic-arabic-600-normal.woff2'), weight: '600' });

loadFont({ family: 'Inter Latin', url: staticFile('inter-latin-wght-normal.woff2'), weight: '400 700' });

const SCENE_LIST = [
  { key: 'dawn', C: Dawn, ...SCENES.dawn },
  { key: 'trend', C: Trend, ...SCENES.trend },
  { key: 'app', C: App, ...SCENES.app },
  { key: 'imam', C: Imam, ...SCENES.imam },
  { key: 'cta', C: Cta, ...SCENES.cta },
];

const Sfx = ({ at, name, volume = 0.5 }: { at: number; name: string; volume?: number }) => {
  const { fps } = useVideoConfig();
  return (
    <Sequence from={Math.round(at * fps)} layout="none">
      <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
    </Sequence>
  );
};

export const Reel = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // Sky: night → first light (scene 1), greys out (scene 2), golden dawn from the app scene on.
  const dawn =
    t < SCENES.trend.from
      ? lerp(0.05, 0.4, ramp(t, 0, SCENES.trend.from))
      : t < SCENES.app.from
        ? 0.4 - 0.2 * ramp(t, SCENES.trend.from, SCENES.app.from)
        : lerp(0.2, 0.85, ramp(t, SCENES.app.from, SCENES.app.from + 3));
  const dim = ramp(t, SCENES.trend.from + 2, SCENES.trend.to - 0.5) * (1 - ramp(t, SCENES.app.from - 0.3, SCENES.app.from + 0.8));

  // Day-counter ticks: frequent at first, then spaced out.
  const ticks = [0.35, 0.6, 0.85, 1.1, 1.35, 1.6, 1.85, 2.1, 2.35, 2.6].map((d) => BEATS.streak + d);

  return (
    <AbsoluteFill style={{ backgroundColor: '#0b1d3a' }}>
      <Sky dawn={dawn} dim={dim} />
      <Stars t={t} opacity={1 - ramp(t, SCENES.app.from, SCENES.app.from + 2.5)} />
      {SCENE_LIST.map(({ key, C, from, to }) => {
        if (t < from - 0.3 || t > to + 0.3) return null;
        return (
          <AbsoluteFill key={key} style={{ opacity: sceneOpacity(t, from, to) }}>
            <C t={t} />
          </AbsoluteFill>
        );
      })}
      <Subtitles t={t} />

      {/* sound */}
      <Sequence from={Math.round(VO_START * fps)} layout="none">
        <Audio src={staticFile('voiceover.mp3')} />
      </Sequence>
      <Sfx at={0} name="breeze" volume={0.35} />
      <Sfx at={SCENES.trend.from - 0.25} name="whoosh" volume={0.3} />
      <Sfx at={SCENES.app.from - 0.25} name="whoosh" volume={0.3} />
      <Sfx at={BEATS.logo + 0.1} name="chime" volume={0.18} />
      <Sfx at={BEATS.card} name="whoosh" volume={0.22} />
      <Sfx at={BEATS.scanBeep} name="beep" volume={0.28} />
      {ticks.map((a) => (
        <Sfx key={a} at={a} name="tick" volume={0.18} />
      ))}
      <Sfx at={BEATS.streak + 2.75} name="chime" volume={0.25} />
      <Sfx at={SCENES.imam.from - 0.2} name="whoosh" volume={0.25} />
      <Sfx at={BEATS.gift} name="chime" volume={0.25} />
      <Sfx at={SCENES.cta.from - 0.2} name="whoosh" volume={0.25} />
      <Sfx at={BEATS.chips} name="pop" volume={0.25} />
      <Sfx at={BEATS.message} name="pop" volume={0.3} />
      <Sfx at={BEATS.follow} name="pop" volume={0.3} />
      <Sfx at={SCENES.cta.from + 1} name="breeze" volume={0.22} />
    </AbsoluteFill>
  );
};
