// Scene 5: free + charity; message us; follow us.
import { Logo, Mosque } from '../art';
import { pop, ramp } from '../anim';
import { C, FONT } from '../theme';
import { BEATS, SCENES } from '../timing';
import { Pill, PopIn } from '../ui';

const Icon = ({ d }: { d: string }) => (
  <svg width={48} height={48} viewBox="0 0 24 24">
    <path d={d} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Cta = ({ t }: { t: number }) => {
  const from = SCENES.cta.from;
  const l = pop(t, from + 0.05, 0.7);
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, opacity: 0.75 * ramp(t, from, from + 1.2) }}>
        <Mosque top={1240} lit={1} />
      </div>
      <div
        style={{
          position: 'absolute',
          top: 330,
          left: 0,
          right: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          opacity: ramp(t, from, from + 0.3),
          scale: `${0.7 + 0.3 * l}`,
        }}
      >
        <Logo size={250} />
        <div dir="rtl" style={{ fontFamily: FONT, fontSize: 100, fontWeight: 700, color: C.white, marginTop: 34 }}>
          رجال الفجر
        </div>
      </div>

      <PopIn t={t} at={BEATS.chips} style={{ top: 800, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 24 }}>
        <Pill>مجاني</Pill>
        <Pill>خيري</Pill>
        <Pill>للأئمة والأسر</Pill>
      </PopIn>

      <PopIn t={t} at={BEATS.message} style={{ top: 1000, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
        <Pill gold big>
          <Icon d="M4 5h16v11H8l-4 4z" />
          أرسل لنا رسالة
        </Pill>
      </PopIn>

      <PopIn t={t} at={BEATS.follow} style={{ top: 1170, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 }}>
        <Pill big>
          <Icon d="M12 5v14M5 12h14" />
          تابعنا
        </Pill>
        <div style={{ fontFamily: FONT, fontSize: 52, fontWeight: 600, color: C.gold2, direction: 'ltr' }}>@rijal.al.fajr</div>
      </PopIn>
    </>
  );
};
