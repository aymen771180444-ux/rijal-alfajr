// Scene 3: the app. Logo → each child has his own QR card → it is scanned → the streak grows.
import { Child, Flame, Logo, QrCode } from '../art';
import { lerp, pop, ramp } from '../anim';
import { C, FONT, arNum } from '../theme';
import { BEATS, SCENES } from '../timing';
import { Card, Title } from '../ui';

export const App = ({ t }: { t: number }) => {
  const lt = t - SCENES.app.from;
  const { logo, card, scan, scanBeep, streak } = BEATS;

  // Phase A: logo + name (fades away when the card arrives).
  const logoIn = pop(t, logo, 0.7);
  const logoOut = ramp(t, card - 0.3, card + 0.2);

  // Phase B/C: the card slides up; a scanner frame sweeps it; green check on the beep.
  const cardIn = ramp(t, card, card + 0.6);
  const cardOut = ramp(t, streak - 0.2, streak + 0.4);
  const scanIn = ramp(t, scan, scan + 0.3);
  const laser = ramp(t, scan + 0.1, scanBeep, (k) => k);
  const ok = pop(t, scanBeep, 0.45);

  // Phase D: streak counter 1 → 30.
  const sIn = ramp(t, streak, streak + 0.4);
  const count = Math.max(1, Math.round(lerp(1, 30, ramp(t, streak + 0.3, streak + 2.7, (k) => k * k))));

  return (
    <>
      {/* A — logo */}
      <div
        style={{
          position: 'absolute',
          top: 560,
          left: 0,
          right: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 40,
          opacity: Math.min(ramp(t, logo, logo + 0.3), 1 - logoOut),
          scale: `${0.7 + 0.3 * logoIn}`,
        }}
      >
        <Logo size={300} />
        <div dir="rtl" style={{ fontFamily: FONT, fontSize: 92, fontWeight: 700, color: C.white }}>
          تطبيق «رجال الفجر»
        </div>
      </div>

      {/* B — the child's QR card */}
      <Card
        style={{
          left: 170,
          right: 170,
          top: 470,
          height: 880,
          padding: 50,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          opacity: Math.min(cardIn, 1 - cardOut),
          translate: `0px ${(1 - cardIn) * 160 - cardOut * 80}px`,
          background: 'linear-gradient(180deg, rgba(29,58,102,0.95), rgba(17,42,82,0.95))',
        }}
      >
        <div style={{ position: 'relative', width: 150, height: 170 }}>
          <Child x={75} y={175} scale={0.75} />
        </div>
        <div style={{ fontSize: 58, fontWeight: 700, marginTop: 6 }}>أحمد</div>
        <div style={{ fontSize: 34, color: C.label2, marginTop: 4 }}>بطاقة حضور الفجر</div>
        <div
          style={{
            marginTop: 36,
            padding: 26,
            background: '#fff',
            borderRadius: 32,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <QrCode size={380} />
          {/* scanner sweep */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 26 + laser * 380 - 6,
              height: 12,
              background: C.green,
              boxShadow: `0 0 30px ${C.green}`,
              opacity: scanIn * (1 - ok),
            }}
          />
          {/* confirmed */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(48, 209, 88, 0.18)',
              opacity: ramp(t, scanBeep, scanBeep + 0.15),
            }}
          >
            <svg width={220} height={220} viewBox="0 0 100 100" style={{ scale: `${ok}` }}>
              <circle cx="50" cy="50" r="46" fill={C.green} />
              <path d="M28 52 L44 67 L73 36" stroke="#fff" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </Card>
      {/* scanner corner brackets around the card while scanning */}
      <svg
        width={520}
        height={520}
        viewBox="0 0 600 600"
        style={{
          position: 'absolute',
          left: 280,
          top: 820,
          opacity: scanIn * (1 - ramp(t, scanBeep + 0.4, scanBeep + 0.8)) * (1 - cardOut),
          scale: `${1.15 - 0.15 * scanIn}`,
        }}
      >
        {[
          'M10 110 L10 10 L110 10',
          'M490 10 L590 10 L590 110',
          'M590 490 L590 590 L490 590',
          'M110 590 L10 590 L10 490',
        ].map((d) => (
          <path key={d} d={d} stroke={C.gold} strokeWidth={14} fill="none" strokeLinecap="round" />
        ))}
      </svg>

      {/* D — the streak */}
      <div
        style={{
          position: 'absolute',
          top: 520,
          left: 0,
          right: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          opacity: sIn,
          scale: `${0.8 + 0.2 * sIn}`,
        }}
      >
        <div style={{ scale: `${1 + 0.06 * Math.sin(lt * 6)}` }}>
          <Flame size={260} t={lt} />
        </div>
        <div style={{ fontFamily: FONT, fontSize: 230, fontWeight: 700, color: C.gold2, lineHeight: 1, marginTop: 10 }}>
          {arNum(count)}
        </div>
        <div dir="rtl" style={{ fontFamily: FONT, fontSize: 60, fontWeight: 600, color: C.white, marginTop: 10 }}>
          {count === 1 ? 'يوم' : count <= 10 ? 'أيام' : 'يومًا'} في صلاة الفجر
        </div>
        <div style={{ display: 'flex', gap: 14, marginTop: 50, direction: 'rtl' }}>
          {Array.from({ length: 7 }, (_, i) => (
            <div
              key={i}
              style={{
                width: 70,
                height: 70,
                borderRadius: 20,
                background: count > i * 4 ? C.gold : 'rgba(255,255,255,0.1)',
                boxShadow: count > i * 4 ? '0 0 24px rgba(242,193,78,0.6)' : 'none',
              }}
            />
          ))}
        </div>
      </div>

      <div style={{ opacity: 1 - ramp(t, streak - 0.2, streak + 0.2) }}>
        <Title t={t} at={card + 0.1} text="لكل طفل رمز QR" top={300} />
      </div>
      <div style={{ opacity: sIn }}>
        <Title t={t} at={streak} text="سلسلة أيامه تكبر" top={300} />
      </div>
    </>
  );
};
