import type { CSSProperties, ReactNode } from 'react';
import { pop, ramp } from './anim';
import { C, FONT } from './theme';
import { PHRASES } from './timing';

const text: CSSProperties = { fontFamily: FONT, color: C.white, direction: 'rtl', textAlign: 'center' };

/** Big heading near the top (inside the reels safe area), with an optional sub-line. */
export const Title = ({
  t,
  at,
  text: title,
  sub,
  subAt = at + 0.6,
  top = 250,
}: {
  t: number;
  at: number;
  text: string;
  sub?: string;
  subAt?: number;
  top?: number;
}) => (
  <div dir="rtl" lang="ar" style={{ position: 'absolute', top, left: 70, right: 70, ...text }}>
    <div
      style={{
        fontSize: 104,
        fontWeight: 700,
        lineHeight: 1.15,
        opacity: ramp(t, at, at + 0.5),
        translate: `0px ${(1 - ramp(t, at, at + 0.7)) * 40}px`,
        textShadow: '0 6px 30px rgba(0,0,0,0.35)',
      }}
    >
      {title}
    </div>
    {sub && (
      <div
        style={{
          marginTop: 22,
          fontSize: 50,
          fontWeight: 500,
          lineHeight: 1.35,
          color: C.label2,
          opacity: ramp(t, subAt, subAt + 0.5),
          translate: `0px ${(1 - ramp(t, subAt, subAt + 0.7)) * 24}px`,
        }}
      >
        {sub}
      </div>
    )}
  </div>
);

/** Spoken words as subtitles (most reels are watched muted). Placed above the app's bottom UI. */
export const Subtitles = ({ t }: { t: number }) => {
  const p = PHRASES.find((x) => t >= x.from - 0.05 && t < x.to + 0.12);
  if (!p) return null;
  const o = Math.min(ramp(t, p.from - 0.05, p.from + 0.15), 1 - ramp(t, p.to - 0.05, p.to + 0.12));
  return (
    <div
      style={{
        position: 'absolute',
        left: 90,
        right: 150, // keep clear of the like/comment buttons on the right
        bottom: 430,
        display: 'flex',
        justifyContent: 'center',
        opacity: o,
      }}
    >
      <div
        dir="rtl"
        lang="ar"
        style={{
          ...text,
          fontSize: 48,
          fontWeight: 700,
          lineHeight: 1.35,
          padding: '14px 30px',
          borderRadius: 26,
          background: 'rgba(6, 16, 36, 0.62)',
          backdropFilter: 'blur(6px)',
        }}
      >
        {p.text}
      </div>
    </div>
  );
};

export const Card = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div
    dir="rtl"
    lang="ar"
    style={{
      position: 'absolute',
      background: 'rgba(17, 42, 82, 0.86)',
      border: `2px solid ${C.hairline}`,
      borderRadius: 48,
      boxShadow: '0 30px 80px rgba(0,0,0,0.4)',
      fontFamily: FONT,
      color: C.white,
      ...style,
    }}
  >
    {children}
  </div>
);

export const PopIn = ({ t, at, children, style }: { t: number; at: number; children: ReactNode; style?: CSSProperties }) => {
  const k = pop(t, at);
  return (
    <div dir="rtl" style={{ position: 'absolute', opacity: ramp(t, at, at + 0.2), scale: `${0.6 + 0.4 * k}`, ...style }}>
      {children}
    </div>
  );
};

export const Pill = ({ children, gold = false, big = false }: { children: ReactNode; gold?: boolean; big?: boolean }) => (
  <div
    dir="rtl"
    lang="ar"
    style={{
      ...text,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 18,
      fontSize: big ? 56 : 44,
      fontWeight: 700,
      padding: big ? '28px 56px' : '18px 40px',
      borderRadius: 999,
      color: gold ? C.night : C.white,
      background: gold ? `linear-gradient(180deg, ${C.gold2}, ${C.gold})` : 'rgba(255,255,255,0.12)',
      border: gold ? 'none' : `2px solid ${C.hairline}`,
      boxShadow: gold ? '0 16px 50px rgba(242,193,78,0.45)' : 'none',
      whiteSpace: 'nowrap',
    }}
  >
    {children}
  </div>
);
