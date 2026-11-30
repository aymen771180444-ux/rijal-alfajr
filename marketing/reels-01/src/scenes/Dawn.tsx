// Scene 1: the campaign filled the mosques with children at Fajr.
import { Child, Crescent, Mosque } from '../art';
import { lerp, ramp } from '../anim';
import { SCENES } from '../timing';
import { Title } from '../ui';

// Children walking to the door from both sides; start time (s), side, speed.
const WALKERS = [
  { start: 0.2, side: 1, lane: 0 },
  { start: 0.9, side: -1, lane: 1 },
  { start: 1.6, side: 1, lane: 1 },
  { start: 2.3, side: -1, lane: 0 },
  { start: 2.9, side: 1, lane: 2 },
  { start: 3.5, side: -1, lane: 2 },
  { start: 4.1, side: 1, lane: 0 },
  { start: 4.6, side: -1, lane: 1 },
  { start: 5.2, side: 1, lane: 2 },
];

export const Dawn = ({ t }: { t: number }) => {
  const { from } = SCENES.dawn;
  const lt = t - from;
  const lit = ramp(lt, 1, 6);
  return (
    <>
      <Crescent x={870} y={620} r={64} />
      <Mosque top={1040} lit={lit} />
      {WALKERS.map((w, i) => {
        const p = ramp(lt, w.start, w.start + 3.2, (k) => k);
        if (p <= 0) return null;
        const groundY = 1800 + w.lane * 30;
        const startX = w.side > 0 ? 1180 : -100;
        const x = lerp(startX, 540 + w.side * (10 + w.lane * 6), p);
        const fade = 1 - ramp(p, 0.82, 1);
        return (
          <Child
            key={i}
            x={x}
            y={groundY}
            scale={0.78 - w.lane * 0.07}
            step={lt * 9 + i}
            flip={w.side < 0}
            opacity={fade}
          />
        );
      })}
      <Title t={lt} at={0.2} text="رجال الفجر" top={300} />
    </>
  );
};
