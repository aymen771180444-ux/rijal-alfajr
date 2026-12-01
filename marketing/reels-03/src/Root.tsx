import { Composition } from 'remotion';
import { Reel } from './Reel';
import { FPS, TOTAL_SECONDS } from './timing';

export const RemotionRoot = () => (
  <Composition
    id="Reel"
    component={Reel}
    durationInFrames={Math.round(TOTAL_SECONDS * FPS)}
    fps={FPS}
    width={1080}
    height={1920}
  />
);
