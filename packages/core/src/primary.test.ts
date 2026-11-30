import { describe, expect, it } from 'vitest';
import { addDays } from './window';
import { PRIMARY_SWITCH_DAYS, primarySwitchTarget, type PrimaryDay } from './primary';

const A = 'mosque-a';
const B = 'mosque-b';
const C = 'mosque-c';

/** `n` consecutive days at `mosqueId` from `start`. */
function run(
  mosqueId: string,
  start: string,
  n: number,
  status: PrimaryDay['status'] = 'confirmed',
): PrimaryDay[] {
  return Array.from({ length: n }, (_, i) => ({ mosqueId, date: addDays(start, i), status }));
}

describe('primarySwitchTarget (D21)', () => {
  it('uses 14 days', () => {
    expect(PRIMARY_SWITCH_DAYS).toBe(14);
  });

  it('switches after 14 confirmed days at another mosque', () => {
    const days = [...run(A, '2026-11-01', 3), ...run(B, '2026-11-04', 14)];
    expect(primarySwitchTarget(A, days)).toBe(B);
  });

  it('13 days are not enough', () => {
    const days = [...run(A, '2026-11-01', 3), ...run(B, '2026-11-04', 13)];
    expect(primarySwitchTarget(A, days)).toBeNull();
  });

  it('a confirmed day at the primary in between resets the count', () => {
    const days = [
      ...run(B, '2026-11-01', 10),
      { mosqueId: A, date: '2026-11-11', status: 'confirmed' as const },
      ...run(B, '2026-11-12', 10),
    ];
    expect(primarySwitchTarget(A, days)).toBeNull();
    expect(primarySwitchTarget(A, [...days, ...run(B, '2026-11-22', 4)])).toBe(B);
  });

  it('pending and rejected days never count (neither at the other mosque nor at the primary)', () => {
    expect(primarySwitchTarget(A, run(B, '2026-11-01', 14, 'pending'))).toBeNull();
    expect(primarySwitchTarget(A, run(B, '2026-11-01', 14, 'rejected'))).toBeNull();
    const days = [
      ...run(B, '2026-11-01', 7),
      { mosqueId: A, date: '2026-11-08', status: 'pending' as const },
      { mosqueId: A, date: '2026-11-09', status: 'rejected' as const },
      ...run(B, '2026-11-10', 7),
    ];
    expect(primarySwitchTarget(A, days)).toBe(B);
  });

  it('days need not be consecutive, and repeated dates count once', () => {
    const days = Array.from({ length: 14 }, (_, i) => ({
      mosqueId: B,
      date: addDays('2026-11-01', i * 2),
      status: 'confirmed' as const,
    }));
    expect(primarySwitchTarget(A, days)).toBe(B);
    const dupes = [...run(B, '2026-11-01', 13), ...run(B, '2026-11-01', 13)];
    expect(primarySwitchTarget(A, dupes)).toBeNull();
  });

  it('days at two other mosques are counted separately', () => {
    const days = [...run(B, '2026-11-01', 7), ...run(C, '2026-11-08', 7)];
    expect(primarySwitchTarget(A, days)).toBeNull();
  });

  it('when two mosques qualify, the one that reached 14 days first wins', () => {
    const days = [...run(C, '2026-11-01', 14), ...run(B, '2026-11-15', 20)];
    expect(primarySwitchTarget(A, days)).toBe(C);
  });

  it('no current primary: no switch (the first scan sets it)', () => {
    expect(primarySwitchTarget(null, run(B, '2026-11-01', 20))).toBeNull();
    expect(primarySwitchTarget(undefined, run(B, '2026-11-01', 20))).toBeNull();
  });

  it('only days at the primary: no switch', () => {
    expect(primarySwitchTarget(A, run(A, '2026-11-01', 30))).toBeNull();
    expect(primarySwitchTarget(A, [])).toBeNull();
  });

  it('order of the input does not matter', () => {
    const days = [...run(A, '2026-11-01', 3), ...run(B, '2026-11-04', 14)].reverse();
    expect(primarySwitchTarget(A, days)).toBe(B);
  });

  it('accepts a custom threshold (min 1)', () => {
    expect(primarySwitchTarget(A, run(B, '2026-11-01', 2), 2)).toBe(B);
    expect(primarySwitchTarget(A, run(B, '2026-11-01', 1), 0)).toBe(B);
  });
});
