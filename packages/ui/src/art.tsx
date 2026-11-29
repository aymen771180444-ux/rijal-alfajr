import { useId, type ReactNode } from 'react';

/*
 * Small friendly illustrations for the wizards (SVG + CSS, no photos, no emoji). Night blue and dawn
 * gold like the rest of the kit. Every drawing uses a 160 × 120 canvas and is decorative
 * (aria-hidden): the step title says the same thing in words.
 */

type Url = (name: 'gold' | 'night' | 'sky' | 'glow' | 'white' | 'coral' | 'green') => string;

function Frame({
  children,
  className,
  glow = true,
}: {
  children: (u: Url) => ReactNode;
  className?: string;
  glow?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const u: Url = (name) => `url(#${id}-${name})`;
  return (
    <svg
      className={`ui-art${className ? ` ${className}` : ''}`}
      viewBox="0 0 160 120"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe39c" />
          <stop offset="0.55" stopColor="#f2c14e" />
          <stop offset="1" stopColor="#e48e2c" />
        </linearGradient>
        <linearGradient id={`${id}-night`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#35609e" />
          <stop offset="1" stopColor="#173462" />
        </linearGradient>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e3edff" />
          <stop offset="1" stopColor="#93b2ea" />
        </linearGradient>
        <linearGradient id={`${id}-white`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dfe7f5" />
        </linearGradient>
        <linearGradient id={`${id}-coral`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb38a" />
          <stop offset="1" stopColor="#f2734e" />
        </linearGradient>
        <linearGradient id={`${id}-green`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7ee89a" />
          <stop offset="1" stopColor="#2fbf5b" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f2c14e" stopOpacity="0.34" />
          <stop offset="0.6" stopColor="#f2c14e" stopOpacity="0.1" />
          <stop offset="1" stopColor="#f2c14e" stopOpacity="0" />
        </radialGradient>
      </defs>
      {glow && <ellipse cx="80" cy="62" rx="74" ry="56" fill={u('glow')} />}
      {children(u)}
    </svg>
  );
}

/** Four-point sparkle centred on (x, y). */
function sparkle(x: number, y: number, r: number): string {
  const k = r * 0.28;
  return `M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}Z`;
}

/** Five-point star centred on (x, y). */
function star(x: number, y: number, R: number, r = R * 0.46): string {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? R : r;
    d += `${i === 0 ? 'M' : 'L'}${(x + rad * Math.cos(a)).toFixed(2)} ${(y + rad * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

function Sparkles({ points }: { points: [number, number, number][] }) {
  return (
    <g className="ui-art-twinkle" fill="#fff4cf">
      {points.map(([x, y, r], i) => (
        <path key={i} d={sparkle(x, y, r)} style={{ animationDelay: `${i * 0.45}s` }} />
      ))}
    </g>
  );
}

/** Crescent moon: a disc with a masked "bite", so it sits on any background. */
function Crescent({
  x,
  y,
  r,
  fill = '#f6d27a',
}: {
  x: number;
  y: number;
  r: number;
  fill?: string;
}) {
  const id = `${useId().replace(/[^a-zA-Z0-9]/g, '')}-moon`;
  return (
    <g>
      <mask id={id}>
        <rect x={x - r - 1} y={y - r - 1} width={r * 2 + 2} height={r * 2 + 2} fill="#fff" />
        <circle cx={x + r * 0.45} cy={y - r * 0.28} r={r * 0.86} fill="#000" />
      </mask>
      <circle cx={x} cy={y} r={r} fill={fill} mask={`url(#${id})`} />
    </g>
  );
}

/** A mosque silhouette (dome + optional minarets) standing on y = base. */
function MosqueShape({
  cx,
  base,
  w,
  u,
  minarets = 1,
  door = true,
}: {
  cx: number;
  base: number;
  w: number;
  u: Url;
  minarets?: 0 | 1 | 2;
  door?: boolean;
}) {
  const h = w * 0.42;
  const top = base - h;
  const dome = w * 0.36;
  const mw = w * 0.11;
  const mh = h + dome * 1.5;
  const minaret = (x: number) => (
    <g>
      <rect x={x - mw / 2} y={base - mh} width={mw} height={mh} rx={mw * 0.2} fill={u('night')} />
      <rect
        x={x - mw * 0.75}
        y={base - mh * 0.72}
        width={mw * 1.5}
        height={mw * 0.45}
        rx={mw * 0.2}
        fill="#f2c14e"
        opacity="0.9"
      />
      <path
        d={`M${x - mw * 0.6} ${base - mh}L${x} ${base - mh - mw * 1.6}L${x + mw * 0.6} ${base - mh}Z`}
        fill={u('gold')}
      />
    </g>
  );
  return (
    <g>
      {minarets >= 1 && minaret(cx + w / 2 + mw * 0.2)}
      {minarets === 2 && minaret(cx - w / 2 - mw * 0.2)}
      <rect x={cx - w / 2} y={top} width={w} height={h} rx="3" fill={u('night')} />
      <path
        d={`M${cx - dome} ${top + 1}C${cx - dome} ${top - dome * 1.1} ${cx + dome} ${top - dome * 1.1} ${cx + dome} ${top + 1}Z`}
        fill={u('gold')}
      />
      <path
        d={`M${cx} ${top - dome * 0.86}v-${dome * 0.42}`}
        stroke="#f6d27a"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {door && (
        <path
          d={`M${cx - w * 0.1} ${base}v-${h * 0.42}a${w * 0.1} ${w * 0.1} 0 0 1 ${w * 0.2} 0v${h * 0.42}Z`}
          fill="#ffe7a8"
        />
      )}
      <path
        d={`M${cx - w * 0.34} ${top + h * 0.62}v-${h * 0.16}a${w * 0.055} ${w * 0.055} 0 0 1 ${w * 0.11} 0v${h * 0.16}Z`}
        fill="#ffe7a8"
        opacity="0.75"
      />
      <path
        d={`M${cx + w * 0.23} ${top + h * 0.62}v-${h * 0.16}a${w * 0.055} ${w * 0.055} 0 0 1 ${w * 0.11} 0v${h * 0.16}Z`}
        fill="#ffe7a8"
        opacity="0.75"
      />
    </g>
  );
}

/** Welcome / language: a mosque on a hill under a crescent and stars. */
export function ArtWelcome() {
  return (
    <Frame>
      {(u) => (
        <>
          <g className="ui-art-float">
            <Crescent x={122} y={30} r={14} />
          </g>
          <Sparkles
            points={[
              [34, 24, 5],
              [58, 12, 3.5],
              [98, 18, 3],
              [142, 58, 3.5],
            ]}
          />
          <path d="M4 108C40 90 120 90 156 108V114H4Z" fill="#1d3a66" />
          <MosqueShape cx={80} base={100} w={52} u={u} minarets={1} />
        </>
      )}
    </Frame>
  );
}

/** First name: a name badge with a gold star. */
export function ArtNameTag() {
  return (
    <Frame>
      {(u) => (
        <>
          <g className="ui-art-float">
            <g transform="rotate(-7 80 64)">
              <rect x="30" y="36" width="100" height="60" rx="13" fill={u('night')} />
              <rect
                x="30.5"
                y="36.5"
                width="99"
                height="59"
                rx="12.5"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.18"
              />
              <path d="M30 49a13 13 0 0 1 13-13h74a13 13 0 0 1 13 13v3H30Z" fill={u('gold')} />
              <rect x="70" y="41" width="20" height="5" rx="2.5" fill="#0b1d3a" opacity="0.35" />
              <path d={star(53, 73, 12)} fill={u('gold')} />
              <rect x="72" y="65" width="44" height="7" rx="3.5" fill="#e3edff" />
              <rect x="72" y="78" width="28" height="6" rx="3" fill="#e3edff" opacity="0.45" />
            </g>
          </g>
          <Sparkles
            points={[
              [24, 30, 5],
              [140, 26, 4],
              [136, 98, 3],
            ]}
          />
        </>
      )}
    </Frame>
  );
}

function Lantern({ x, y, s, u }: { x: number; y: number; s: number; u: Url }) {
  const w = 22 * s;
  const h = 34 * s;
  return (
    <g>
      <path d={`M${x} 0V${y}`} stroke="#9db8ee" strokeOpacity="0.55" strokeWidth="1.2" />
      <circle cx={x} cy={y + 1.5 * s} r={2.6 * s} fill="none" stroke="#f2c14e" strokeWidth="1.4" />
      <path
        d={`M${x - w * 0.32} ${y + 4 * s}H${x + w * 0.32}L${x + w * 0.5} ${y + 9 * s}H${x - w * 0.5}Z`}
        fill={u('gold')}
      />
      <path
        d={`M${x - w / 2} ${y + 9 * s}C${x - w * 0.7} ${y + 9 * s + h * 0.5} ${x - w * 0.7} ${y + 9 * s + h * 0.5} ${x - w / 2} ${y + 9 * s + h}H${x + w / 2}C${x + w * 0.7} ${y + 9 * s + h * 0.5} ${x + w * 0.7} ${y + 9 * s + h * 0.5} ${x + w / 2} ${y + 9 * s}Z`}
        fill={u('gold')}
      />
      <rect
        x={x - w * 0.3}
        y={y + 13 * s}
        width={w * 0.6}
        height={h - 8 * s}
        rx={w * 0.3}
        fill="#fff3cc"
      />
      <path
        d={`M${x} ${y + 13 * s}V${y + 5 * s + h}`}
        stroke="#e48e2c"
        strokeWidth={1.2 * s}
        opacity="0.6"
      />
      <path
        d={`M${x - w * 0.34} ${y + 9 * s + h}H${x + w * 0.34}L${x + w * 0.18} ${y + 14 * s + h}H${x - w * 0.18}Z`}
        fill={u('gold')}
      />
    </g>
  );
}

/** Father's name: a big lantern and a small one, side by side. */
export function ArtLanterns() {
  return (
    <Frame>
      {(u) => (
        <>
          <ellipse cx="66" cy="62" rx="26" ry="30" fill="#f2c14e" opacity="0.12" />
          <Lantern x={64} y={24} s={1.45} u={u} />
          <g className="ui-art-swing" style={{ transformOrigin: '108px 0px' }}>
            <Lantern x={108} y={40} s={0.95} u={u} />
          </g>
          <Sparkles
            points={[
              [28, 40, 4.5],
              [136, 30, 3.5],
              [140, 98, 4],
            ]}
          />
        </>
      )}
    </Frame>
  );
}

/** Age: toy blocks with a star, a moon and dots. */
export function ArtBlocks() {
  return (
    <Frame>
      {(u) => (
        <>
          <ellipse cx="80" cy="106" rx="54" ry="6" fill="#0b1d3a" opacity="0.45" />
          <g>
            <rect x="34" y="64" width="42" height="42" rx="9" fill={u('sky')} />
            <path d={star(55, 85, 11)} fill="#f2c14e" />
          </g>
          <g>
            <rect x="84" y="64" width="42" height="42" rx="9" fill={u('coral')} />
            <circle cx="96" cy="76" r="4" fill="#fff" opacity="0.9" />
            <circle cx="114" cy="94" r="4" fill="#fff" opacity="0.9" />
            <circle cx="105" cy="85" r="4" fill="#fff" opacity="0.9" />
          </g>
          <g className="ui-art-float">
            <g transform="rotate(-8 80 40)">
              <rect x="59" y="18" width="42" height="42" rx="9" fill={u('gold')} />
              <Crescent x={78} y={40} r={11} fill="#0b1d3a" />
            </g>
          </g>
          <Sparkles
            points={[
              [24, 40, 4],
              [138, 34, 5],
            ]}
          />
        </>
      )}
    </Frame>
  );
}

/** Country: a globe with a gold pin. */
export function ArtGlobe() {
  return (
    <Frame>
      {(u) => (
        <>
          <circle cx="80" cy="64" r="40" fill={u('night')} />
          <g fill="none" stroke="#9db8ee" strokeOpacity="0.55" strokeWidth="1.3">
            <ellipse cx="80" cy="64" rx="16" ry="40" />
            <ellipse cx="80" cy="64" rx="31" ry="40" />
            <path d="M42 50H118M40 64H120M42 78H118" />
          </g>
          <path
            d="M58 44c8-4 16-2 20 4s-2 10 4 14 2 12-6 12-10-8-16-8-10-4-8-10 2-10 6-12Z"
            fill="#93b2ea"
            opacity="0.55"
          />
          <path
            d="M94 74c6-2 12 2 14 8s-4 10-10 8-10-4-10-8 2-6 6-8Z"
            fill="#93b2ea"
            opacity="0.55"
          />
          <circle cx="80" cy="64" r="40" fill="none" stroke="#ffffff" strokeOpacity="0.2" />
          <ellipse
            cx="80"
            cy="64"
            rx="62"
            ry="16"
            fill="none"
            stroke="#f2c14e"
            strokeOpacity="0.7"
            strokeWidth="1.5"
            strokeDasharray="4 5"
            transform="rotate(-14 80 64)"
          />
          <g className="ui-art-bounce">
            <path d="M104 46s-12-11-12-20a12 12 0 0 1 24 0c0 9-12 20-12 20Z" fill={u('gold')} />
            <circle cx="104" cy="26" r="4.5" fill="#0b1d3a" />
          </g>
          <Sparkles
            points={[
              [26, 26, 4],
              [138, 92, 4],
            ]}
          />
        </>
      )}
    </Frame>
  );
}

/** Done: a trophy with confetti. */
export function ArtTrophy() {
  const confetti: [number, number, number, string][] = [
    [26, 30, 20, '#f2c14e'],
    [40, 70, -30, '#9db8ee'],
    [130, 26, 40, '#ff8f6b'],
    [140, 66, -10, '#7ee89a'],
    [118, 98, 25, '#f6d27a'],
    [34, 100, 60, '#ff8f6b'],
  ];
  return (
    <Frame>
      {(u) => (
        <>
          <g className="ui-art-twinkle">
            {confetti.map(([x, y, r, c], i) => (
              <rect
                key={i}
                x={x}
                y={y}
                width="8"
                height="4"
                rx="1.5"
                fill={c}
                transform={`rotate(${r} ${x + 4} ${y + 2})`}
                style={{ animationDelay: `${i * 0.3}s` }}
              />
            ))}
          </g>
          <g className="ui-art-float">
            <path
              d="M54 30c-14 0-16 22 4 26M106 30c14 0 16 22-4 26"
              fill="none"
              stroke="#f2c14e"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path d="M54 20h52v18c0 18-11 30-26 30S54 56 54 38Z" fill={u('gold')} />
            <path d="M60 24h8v14c0 10 4 18 10 22-10-2-18-10-18-22Z" fill="#fff" opacity="0.3" />
            <path d={star(80, 40, 10)} fill="#fff6d8" />
            <rect x="74" y="66" width="12" height="14" fill={u('gold')} />
            <rect x="60" y="80" width="40" height="14" rx="4" fill={u('night')} />
            <rect x="68" y="85" width="24" height="4" rx="2" fill="#f2c14e" opacity="0.8" />
          </g>
        </>
      )}
    </Frame>
  );
}

/** Region: a folded map with a dashed route and a pin. */
export function ArtMap() {
  return (
    <Frame>
      {(u) => (
        <>
          <path d="M24 34l38-10 36 10 38-10v68l-38 10-36-10-38 10Z" fill={u('sky')} />
          <path d="M62 24v68l36 10V34Z" fill="#7f9fdc" opacity="0.55" />
          <path
            d="M36 80c14-6 18-26 34-24s18 22 34 14 16-22 22-30"
            fill="none"
            stroke="#173462"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeDasharray="1 6"
          />
          <g className="ui-art-bounce">
            <path d="M118 46s-12-11-12-20a12 12 0 0 1 24 0c0 9-12 20-12 20Z" fill={u('gold')} />
            <circle cx="118" cy="26" r="4.5" fill="#0b1d3a" />
          </g>
          <circle cx="36" cy="80" r="5" fill="#f2734e" />
          <Sparkles
            points={[
              [20, 22, 4],
              [146, 96, 4],
            ]}
          />
        </>
      )}
    </Frame>
  );
}

/** Name and city: a mosque in front of small houses. */
export function ArtMosqueCity() {
  return (
    <Frame>
      {(u) => (
        <>
          <g opacity="0.55">
            <rect x="18" y="66" width="22" height="36" rx="3" fill="#2b4f86" />
            <rect x="122" y="58" width="24" height="44" rx="3" fill="#2b4f86" />
            <rect x="140" y="74" width="14" height="28" rx="3" fill="#2b4f86" />
            <rect x="24" y="74" width="5" height="6" rx="1" fill="#f6d27a" />
            <rect x="130" y="66" width="5" height="6" rx="1" fill="#f6d27a" />
            <rect x="130" y="80" width="5" height="6" rx="1" fill="#f6d27a" />
          </g>
          <MosqueShape cx={78} base={102} w={62} u={u} minarets={1} />
          <rect x="10" y="102" width="140" height="4" rx="2" fill="#1d3a66" />
          <Sparkles
            points={[
              [30, 28, 4.5],
              [132, 24, 3.5],
            ]}
          />
        </>
      )}
    </Frame>
  );
}

/** Map step: a pin dropping onto the ground with ripples. */
export function ArtPin() {
  return (
    <Frame>
      {(u) => (
        <>
          <g fill="none" stroke="#9db8ee" strokeWidth="1.6">
            <ellipse cx="80" cy="98" rx="46" ry="11" strokeOpacity="0.25" />
            <ellipse cx="80" cy="98" rx="30" ry="7" strokeOpacity="0.45" />
          </g>
          <ellipse cx="80" cy="98" rx="12" ry="3.5" fill="#0b1d3a" opacity="0.5" />
          <g className="ui-art-bounce">
            <path d="M80 94s-26-23-26-44a26 26 0 0 1 52 0c0 21-26 44-26 44Z" fill={u('gold')} />
            <circle cx="80" cy="50" r="10" fill="#0b1d3a" />
            <path
              d="M64 40a18 18 0 0 1 10-10"
              stroke="#fff"
              strokeOpacity="0.55"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
          </g>
          <Sparkles
            points={[
              [32, 34, 4.5],
              [128, 26, 4],
            ]}
          />
        </>
      )}
    </Frame>
  );
}

/** Fajr: the sun rising behind a small mosque, the last stars fading. */
export function ArtSunrise() {
  return (
    <Frame>
      {(u) => (
        <>
          <g className="ui-art-rise">
            <g stroke="#f6d27a" strokeWidth="3" strokeLinecap="round" opacity="0.75">
              <path d="M80 30v-10M52 40l-7-7M108 40l7-7M40 64H30M120 64h10" />
            </g>
            <circle cx="80" cy="76" r="30" fill={u('gold')} />
          </g>
          <rect x="0" y="86" width="160" height="34" fill="#112a52" />
          <path d="M0 86H160" stroke="#f6d27a" strokeOpacity="0.6" strokeWidth="1.5" />
          <MosqueShape cx={118} base={100} w={30} u={u} minarets={1} door={false} />
          <rect x="0" y="100" width="160" height="20" fill="#0f2345" />
          <Sparkles
            points={[
              [22, 22, 4],
              [140, 16, 3],
              [24, 60, 2.5],
            ]}
          />
        </>
      )}
    </Frame>
  );
}

/** Review: a clipboard with three ticked rows. */
export function ArtChecklist() {
  return (
    <Frame>
      {(u) => (
        <>
          <g className="ui-art-float">
            <rect x="42" y="16" width="76" height="94" rx="10" fill={u('night')} />
            <rect
              x="42.5"
              y="16.5"
              width="75"
              height="93"
              rx="9.5"
              fill="none"
              stroke="#fff"
              strokeOpacity="0.16"
            />
            <rect x="64" y="10" width="32" height="14" rx="5" fill={u('gold')} />
            {[40, 62, 84].map((y) => (
              <g key={y}>
                <circle cx="58" cy={y} r="7" fill={u('green')} />
                <path
                  d={`M54.5 ${y}l2.5 2.5 4.5-5`}
                  fill="none"
                  stroke="#0b1d3a"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="70" y={y - 3} width="36" height="6" rx="3" fill="#e3edff" opacity="0.8" />
              </g>
            ))}
          </g>
          <Sparkles
            points={[
              [26, 30, 4.5],
              [136, 90, 4],
            ]}
          />
        </>
      )}
    </Frame>
  );
}

/** Print cards: a fan of three pocket cards with QR-like squares. */
export function ArtCards() {
  const qr = (x: number, y: number) => (
    <g fill="#0b1d3a">
      <rect x={x} y={y} width="9" height="9" rx="1.5" />
      <rect x={x + 17} y={y} width="9" height="9" rx="1.5" />
      <rect x={x} y={y + 17} width="9" height="9" rx="1.5" />
      <rect x={x + 12} y={y + 12} width="4" height="4" />
      <rect x={x + 19} y={y + 19} width="5" height="5" />
      <rect x={x + 13} y={y + 20} width="3" height="3" />
    </g>
  );
  return (
    <Frame>
      {(u) => (
        <>
          <g transform="rotate(-12 60 70)">
            <rect x="34" y="34" width="50" height="66" rx="8" fill={u('white')} opacity="0.7" />
          </g>
          <g transform="rotate(10 100 70)">
            <rect x="78" y="34" width="50" height="66" rx="8" fill={u('white')} opacity="0.7" />
          </g>
          <g className="ui-art-float">
            <rect x="54" y="26" width="52" height="70" rx="8" fill={u('white')} />
            {qr(67, 36)}
            <rect x="66" y="74" width="28" height="6" rx="3" fill={u('gold')} />
          </g>
          <Sparkles
            points={[
              [24, 28, 4.5],
              [140, 24, 4],
            ]}
          />
        </>
      )}
    </Frame>
  );
}

/** Mosque type pictures for the three choice cards. */
export function ArtMosqueType({ kind }: { kind: 'jami' | 'masjid' | 'musalla' }) {
  return (
    <Frame glow={false} className="ui-art-small">
      {(u) =>
        kind === 'musalla' ? (
          <>
            <rect x="34" y="56" width="92" height="50" rx="5" fill={u('night')} />
            <rect x="30" y="50" width="100" height="9" rx="3" fill={u('gold')} />
            <path d="M68 106V82a12 12 0 0 1 24 0v24Z" fill="#ffe7a8" />
            <Crescent x={80} y={30} r={11} />
          </>
        ) : (
          <MosqueShape
            cx={kind === 'jami' ? 80 : 74}
            base={106}
            w={kind === 'jami' ? 76 : 64}
            u={u}
            minarets={kind === 'jami' ? 2 : 1}
          />
        )
      }
    </Frame>
  );
}
