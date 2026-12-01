import { Easing, interpolate } from 'remotion';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const smooth = Easing.bezier(0.16, 1, 0.3, 1);

/** 0 → 1 between seconds a and b (eased). */
export const ramp = (t: number, a: number, b: number, easing = smooth) =>
  interpolate(t, [a, b], [0, 1], { ...clamp, easing });

/** Overshooting pop-in from 0 to 1 starting at `a`. */
export const pop = (t: number, a: number, dur = 0.5) =>
  interpolate(t, [a, a + dur], [0, 1], { ...clamp, easing: Easing.bezier(0.34, 1.56, 0.64, 1) });

/** Scene visibility: fade in over `f` s after `from`, fade out over `f` s before `to`. */
export const sceneOpacity = (t: number, from: number, to: number, f = 0.35) =>
  Math.min(ramp(t, from - f / 2, from + f / 2), 1 - ramp(t, to - f / 2, to + f / 2));

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
