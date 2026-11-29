export function Flame({ lit = true, size = 120 }: { lit?: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size * 1.2}
      viewBox="0 0 100 120"
      aria-hidden="true"
      className="flame"
    >
      <path
        d="M50 4c6 22 30 34 30 66a30 30 0 0 1-60 0c0-14 6-22 12-30 2 10 8 14 12 14C42 40 38 22 50 4z"
        fill={lit ? '#f2a33a' : '#5b6b8a'}
      />
      <path
        d="M50 54c4 12 16 18 16 34a16 16 0 0 1-32 0c0-8 4-12 8-18 2 5 5 7 7 7-2-8-1-16 1-23z"
        fill={lit ? '#f2c14e' : '#7d8aa6'}
      />
    </svg>
  );
}

export function Cloud({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="cloud">
      <path
        d="M7 18a4.5 4.5 0 0 1-.4-8.98A6 6 0 0 1 18 9.5a4.2 4.2 0 0 1-.5 8.5z"
        fill="#cfe0ff"
        stroke="#9db8ee"
        strokeWidth="1"
      />
    </svg>
  );
}

export function Gear({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M19.4 13a7.9 7.9 0 0 0 0-2l2.1-1.6a.5.5 0 0 0 .1-.6l-2-3.5a.5.5 0 0 0-.6-.2l-2.5 1a7.3 7.3 0 0 0-1.7-1l-.4-2.6a.5.5 0 0 0-.5-.4h-4a.5.5 0 0 0-.5.4l-.4 2.6a7.3 7.3 0 0 0-1.7 1l-2.5-1a.5.5 0 0 0-.6.2l-2 3.5a.5.5 0 0 0 .1.6L4.6 11a7.9 7.9 0 0 0 0 2l-2.1 1.6a.5.5 0 0 0-.1.6l2 3.5c.1.2.4.3.6.2l2.5-1c.5.4 1.1.7 1.7 1l.4 2.6c0 .2.2.4.5.4h4c.3 0 .5-.2.5-.4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1c.2.1.5 0 .6-.2l2-3.5a.5.5 0 0 0-.1-.6zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"
      />
    </svg>
  );
}

export function QrIcon({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M3 3h8v8H3zm2 2v4h4V5zm8-2h8v8h-8zm2 2v4h4V5zM3 13h8v8H3zm2 2v4h4v-4zm8 0h2v2h-2zm4 0h4v2h-4zm-4 4h2v2h-2zm4 0h2v2h-2zm2-2h2v2h-2z"
      />
    </svg>
  );
}
