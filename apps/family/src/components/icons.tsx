import { useId } from 'react';

/** The streak flame (illustration, not chrome): warm gradient when lit, cool slate when not. */
export function Flame({ lit = true, size = 120 }: { lit?: boolean; size?: number }) {
  const id = useId().replace(/:/g, '');
  const outer = lit ? ['#ffd36b', '#f6a23a', '#ea6a2a'] : ['#8a9ab8', '#66779a', '#4c5c80'];
  const inner = lit ? ['#fff6d8', '#ffd76e'] : ['#b6c1d6', '#8d9bb8'];
  return (
    <svg
      width={size}
      height={size * 1.2}
      viewBox="0 0 100 120"
      aria-hidden="true"
      className={lit ? 'flame lit' : 'flame'}
    >
      <defs>
        <linearGradient id={`${id}o`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={outer[0]} />
          <stop offset="0.55" stopColor={outer[1]} />
          <stop offset="1" stopColor={outer[2]} />
        </linearGradient>
        <linearGradient id={`${id}i`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={inner[0]} />
          <stop offset="1" stopColor={inner[1]} />
        </linearGradient>
      </defs>
      <path
        d="M50 3c7 21 31 33 31 66a31 31 0 0 1-62 0c0-14 6-23 12-31 2 10 8 15 12 15C41 40 37 22 50 3z"
        fill={`url(#${id}o)`}
      />
      <path
        d="M50 50c5 13 18 20 18 37a18 18 0 0 1-36 0c0-9 4-14 9-20 2 6 5 8 8 8-2-9-1-17 1-25z"
        fill={`url(#${id}i)`}
      />
    </svg>
  );
}

/** Soft filled cloud: "waiting to sync". */
export function Cloud({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="cloud">
      <path
        d="M7 18a4.5 4.5 0 0 1-.4-8.98A6 6 0 0 1 18 9.5a4.2 4.2 0 0 1-.5 8.5z"
        fill="#d6e4ff"
        stroke="#9db8ee"
        strokeWidth="1"
      />
    </svg>
  );
}

const AVATAR_COLORS = ['#f2c14e', '#5ac8fa', '#34c759', '#ff9f0a', '#bf5af2', '#ff6482'];

/** Colored initial circle so a child finds his own tab before he can read. */
export function Avatar({ id, name, size = 32 }: { id: string; name: string; size?: number }) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const bg = AVATAR_COLORS[h % AVATAR_COLORS.length];
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ inlineSize: size, blockSize: size, background: bg, fontSize: size * 0.48 }}
    >
      {Array.from(name.trim())[0] ?? ''}
    </span>
  );
}
