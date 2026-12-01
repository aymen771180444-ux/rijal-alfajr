// Flat drawings used by the scenes. People have NO facial features (owner's rule for this reel).
import { C } from './theme';

/** Night-to-dawn sky. `dawn` 0 = deep night, 1 = golden dawn; `dim` greys it out (the "trend fades" scene). */
export const Sky = ({ dawn, dim = 0 }: { dawn: number; dim?: number }) => {
  const mix = (a: number[], b: number[], k: number) =>
    `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(',')})`;
  const top = mix([6, 16, 36], [17, 42, 82], dawn);
  const mid = mix([11, 29, 58], [72, 86, 140], dawn);
  const low = mix([17, 42, 82], [242, 176, 92], dawn);
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(180deg, ${top} 0%, ${mid} 58%, ${low} 100%)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: '#2a2f3a',
          opacity: dim * 0.55,
          mixBlendMode: 'saturation',
        }}
      />
      <div style={{ position: 'absolute', inset: 0, background: '#0a1222', opacity: dim * 0.35 }} />
    </div>
  );
};

const STARS = Array.from({ length: 46 }, (_, i) => {
  const r = (k: number) => {
    const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  return { x: r(1) * 1080, y: r(2) * 1000, s: 2 + r(3) * 4, p: r(4) * Math.PI * 2 };
});

export const Stars = ({ t, opacity }: { t: number; opacity: number }) => (
  <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, opacity }}>
    {STARS.map((s, i) => (
      <circle
        key={i}
        cx={s.x}
        cy={s.y}
        r={s.s}
        fill="#fff"
        opacity={0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2 + s.p))}
      />
    ))}
  </svg>
);

export const Crescent = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <svg width={r * 2.4} height={r * 2.4} style={{ position: 'absolute', left: x - r * 1.2, top: y - r * 1.2 }}>
    <defs>
      <mask id="crescent">
        <rect width="100%" height="100%" fill="white" />
        <circle cx={r * 1.62} cy={r * 0.98} r={r * 0.86} fill="black" />
      </mask>
    </defs>
    <circle cx={r * 1.2} cy={r * 1.2} r={r} fill={C.gold2} mask="url(#crescent)" />
  </svg>
);

/** Mosque silhouette, 1080 wide, sits on the bottom edge at `top`. `lit` 0..1 lights the windows. */
export const Mosque = ({ top, lit, windowsOn = 5 }: { top: number; lit: number; windowsOn?: number }) => {
  const win = [380, 450, 540, 630, 700];
  return (
    <svg width={1080} height={760} viewBox="0 0 1080 760" style={{ position: 'absolute', left: 0, top }}>
      <defs>
        <linearGradient id="mosque" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a3360" />
          <stop offset="1" stopColor="#0b1d3a" />
        </linearGradient>
        <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={C.gold} stopOpacity="0.55" />
          <stop offset="1" stopColor={C.gold} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="540" cy="420" rx={420} ry={260} fill="url(#glow)" opacity={lit * 0.8} />
      {/* minarets */}
      {[200, 880].map((x) => (
        <g key={x} fill="url(#mosque)">
          <rect x={x - 26} y={150} width={52} height={610} rx={6} />
          <rect x={x - 38} y={300} width={76} height={20} rx={6} />
          <path d={`M${x - 26} 152 L${x} 70 L${x + 26} 152 Z`} />
          <circle cx={x} cy={58} r={9} fill={C.gold} />
        </g>
      ))}
      {/* dome */}
      <path d="M330 420 C330 230 750 230 750 420 Z" fill="url(#mosque)" />
      <rect x={536} y={190} width={8} height={70} fill={C.gold} />
      <circle cx={540} cy={186} r={12} fill={C.gold} />
      {/* hall */}
      <rect x={290} y={410} width={500} height={350} rx={10} fill="url(#mosque)" />
      {/* windows */}
      {win.map((x, i) => (
        <path
          key={x}
          d={`M${x - 22} 560 L${x - 22} 505 C${x - 22} 475 ${x + 22} 475 ${x + 22} 505 L${x + 22} 560 Z`}
          fill={C.gold}
          opacity={i < windowsOn ? 0.18 + lit * 0.82 : 0.12}
        />
      ))}
      {/* door */}
      <path d="M500 760 L500 640 C500 600 580 600 580 640 L580 760 Z" fill={C.gold} opacity={0.25 + lit * 0.6} />
    </svg>
  );
};

/** A child in a white thobe and cap. No face: the head is a plain shape. */
export const Child = ({
  x,
  y,
  scale = 1,
  step = 0,
  flip = false,
  opacity = 1,
}: {
  x: number;
  y: number;
  scale?: number;
  step?: number;
  flip?: boolean;
  opacity?: number;
}) => {
  const bob = Math.abs(Math.sin(step)) * 6;
  const leg = Math.sin(step) * 10;
  return (
    <svg
      width={120 * scale}
      height={220 * scale}
      viewBox="0 0 120 220"
      style={{
        position: 'absolute',
        left: x - 60 * scale,
        top: y - 220 * scale - bob * scale,
        opacity,
        scale: flip ? '-1 1' : undefined,
      }}
    >
      <rect x={44 + leg} y={180} width={14} height={36} rx={7} fill="#c99a72" />
      <rect x={62 - leg} y={180} width={14} height={36} rx={7} fill="#c99a72" />
      <path d="M30 80 C30 66 90 66 90 80 L100 190 C100 198 20 198 20 190 Z" fill={C.thobe} />
      <circle cx={60} cy={46} r={30} fill={C.skin} />
      <path d="M30 42 C30 10 90 10 90 42 Z" fill={C.white} />
    </svg>
  );
};

/** Deterministic QR-like pattern (decorative only, does not encode anything). */
export const QrCode = ({ size, fg = C.night }: { size: number; fg?: string }) => {
  const n = 25;
  const cell = size / n;
  const finder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const cells: [number, number][] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (finder(x, y)) continue;
      const h = Math.sin(x * 91.7 + y * 37.3) * 10000;
      if (h - Math.floor(h) > 0.52) cells.push([x, y]);
    }
  const eye = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x * cell} y={y * cell} width={7 * cell} height={7 * cell} rx={cell * 1.4} fill={fg} />
      <rect x={(x + 1) * cell} y={(y + 1) * cell} width={5 * cell} height={5 * cell} rx={cell} fill="#fff" />
      <rect x={(x + 2) * cell} y={(y + 2) * cell} width={3 * cell} height={3 * cell} rx={cell * 0.7} fill={fg} />
    </g>
  );
  return (
    <svg width={size} height={size}>
      {cells.map(([x, y]) => (
        <rect key={`${x}.${y}`} x={x * cell + 0.5} y={y * cell + 0.5} width={cell - 1} height={cell - 1} rx={cell * 0.3} fill={fg} />
      ))}
      {eye(0, 0)}
      {eye(n - 7, 0)}
      {eye(0, n - 7)}
    </svg>
  );
};

export const Flame = ({ size, t }: { size: number; t: number }) => {
  const w = 1 + Math.sin(t * 9) * 0.03;
  return (
    <svg width={size} height={size * 1.3} viewBox="0 0 100 130" style={{ scale: `${w} ${2 - w}` }}>
      <defs>
        <linearGradient id="flame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe39c" />
          <stop offset="0.5" stopColor={C.gold} />
          <stop offset="1" stopColor={C.flame} />
        </linearGradient>
      </defs>
      <path d="M50 4 C58 34 92 50 92 86 C92 112 72 128 50 128 C28 128 8 112 8 86 C8 62 26 52 32 30 C40 46 44 50 50 54 C52 36 50 20 50 4 Z" fill="url(#flame)" />
      <path d="M50 70 C56 84 70 90 70 106 C70 118 60 124 50 124 C40 124 30 118 30 106 C30 94 42 88 50 70 Z" fill="#fff4cf" opacity={0.85} />
    </svg>
  );
};

/** App icon: gold sun on night blue (same as apps/family/public/icon.svg). */
export const Logo = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 512 512">
    <rect width="512" height="512" rx="112" fill={C.night} stroke={C.gold} strokeOpacity={0.5} strokeWidth={6} />
    <circle cx="256" cy="256" r="120" fill={C.gold} />
  </svg>
);
