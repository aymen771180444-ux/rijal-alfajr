// Scene 4: the imam sees, at a glance, who kept coming and for how many days → prizes.
import { Flame } from '../art';
import { pop, ramp } from '../anim';
import { C, FONT, arNum } from '../theme';
import { BEATS, SCENES } from '../timing';
import { Title } from '../ui';

// Example names only (no real children).
const ROWS = [
  { name: 'أحمد', days: 30 },
  { name: 'يوسف', days: 24 },
  { name: 'عمر', days: 18 },
  { name: 'خالد', days: 11 },
  { name: 'سالم', days: 6 },
];

export const Imam = ({ t }: { t: number }) => {
  const from = SCENES.imam.from;
  const lt = t - from;
  const phone = ramp(t, from, from + 0.6);
  const hl = ramp(t, BEATS.highlight, BEATS.highlight + 0.4);
  const gift = pop(t, BEATS.gift, 0.6);
  return (
    <>
      {/* phone */}
      <div
        dir="rtl"
        lang="ar"
        style={{
          position: 'absolute',
          left: 190,
          top: 450,
          width: 700,
          height: 900,
          borderRadius: 90,
          background: '#050b17',
          border: '6px solid #2b3f63',
          padding: 26,
          opacity: phone,
          translate: `0px ${(1 - phone) * 200}px`,
          boxShadow: '0 40px 100px rgba(0,0,0,0.5)',
          fontFamily: FONT,
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 66,
            background: `linear-gradient(180deg, ${C.night2}, ${C.night})`,
            padding: '44px 34px',
            boxSizing: 'border-box',
            color: C.white,
          }}
        >
          <div style={{ fontSize: 30, color: C.label2 }}>تطبيق المسجد</div>
          <div style={{ fontSize: 54, fontWeight: 700, marginTop: 6, marginBottom: 30 }}>أبطال الفجر</div>
          {ROWS.map((r, i) => {
            const k = ramp(t, from + 0.5 + i * 0.25, from + 1 + i * 0.25);
            const top3 = i < 3;
            return (
              <div
                key={r.name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 20,
                  padding: '16px 26px',
                  marginBottom: 14,
                  borderRadius: 28,
                  background: top3 && hl > 0 ? `rgba(242,193,78,${0.08 + 0.14 * hl})` : 'rgba(255,255,255,0.06)',
                  border: `2px solid ${top3 ? `rgba(242,193,78,${0.6 * hl})` : 'transparent'}`,
                  opacity: k,
                  translate: `${(1 - k) * -80}px 0px`,
                }}
              >
                <div
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 32,
                    background: 'rgba(157,184,238,0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 32,
                    fontWeight: 700,
                  }}
                >
                  {arNum(i + 1)}
                </div>
                <div style={{ fontSize: 46, fontWeight: 600, flex: 1 }}>{r.name}</div>
                <Flame size={38} t={lt + i} />
                <div style={{ fontSize: 46, fontWeight: 700, color: C.gold2, minWidth: 70, textAlign: 'left' }}>
                  {arNum(r.days)}
                </div>
                <div style={{ fontSize: 30, color: C.label2 }}>يومًا</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* prize */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 1110,
          opacity: ramp(t, BEATS.gift, BEATS.gift + 0.2),
          scale: `${0.4 + 0.6 * gift}`,
          rotate: `${(1 - gift) * -20}deg`,
        }}
      >
        <svg width={200} height={200} viewBox="0 0 100 100">
          <rect x="12" y="40" width="76" height="52" rx="6" fill={C.gold} />
          <rect x="6" y="28" width="88" height="18" rx="5" fill={C.gold2} />
          <rect x="44" y="28" width="12" height="64" fill={C.flame} />
          <path d="M50 28 C38 8 20 14 30 26 Z M50 28 C62 8 80 14 70 26 Z" fill={C.flame} />
        </svg>
      </div>

      <Title t={t} at={from + 0.1} text="والإمام يعرف" top={280} />
    </>
  );
};
