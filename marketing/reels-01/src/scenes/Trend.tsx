// Scene 2: trends rise and fall; the mosque empties again.
import { Mosque } from '../art';
import { ramp } from '../anim';
import { C, FONT } from '../theme';
import { SCENES } from '../timing';
import { Card, Title } from '../ui';

// A trend curve: quick rise, peak, slow fall (chart space 0..800 x 0..380).
const PTS = Array.from({ length: 41 }, (_, i) => {
  const x = i / 40;
  const y = Math.exp(-((x - 0.32) ** 2) / 0.022) * 0.92 + 0.06 * Math.sin(x * 30) * (1 - x) + 0.04;
  return [x * 800, 380 - Math.max(0.03, y) * 340] as const;
});
const PATH = PTS.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
const LEN = 1500;

export const Trend = ({ t }: { t: number }) => {
  const lt = t - SCENES.trend.from;
  const draw = ramp(lt, 0.3, 5.2, (k) => k);
  const empty = ramp(lt, 2.6, 5.8);
  const windowsOn = Math.round(5 - empty * 5);
  const dot = PTS[Math.min(40, Math.floor(draw * 40))];
  return (
    <>
      <Mosque top={1040} lit={0.9 - empty * 0.85} windowsOn={windowsOn} />
      <Card style={{ left: 100, right: 100, top: 560, height: 560, padding: 40, opacity: ramp(lt, 0, 0.4) }}>
        <div style={{ fontFamily: FONT, fontSize: 40, fontWeight: 600, color: C.label2 }}>الاهتمام بالحملة</div>
        <svg width={800} height={400} style={{ marginTop: 30, overflow: 'visible' }}>
          {[0, 1, 2, 3].map((k) => (
            <line key={k} x1={0} x2={800} y1={40 + k * 113} y2={40 + k * 113} stroke="rgba(255,255,255,0.08)" strokeWidth={2} />
          ))}
          <path
            d={PATH}
            fill="none"
            stroke={C.gold}
            strokeWidth={10}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={LEN}
            strokeDashoffset={LEN * (1 - draw)}
          />
          {draw > 0.02 && <circle cx={dot[0]} cy={dot[1]} r={16} fill={C.gold2} />}
        </svg>
      </Card>
      <Title t={lt} at={0.2} text="الترند يأتي ويذهب…" top={300} />
    </>
  );
};
