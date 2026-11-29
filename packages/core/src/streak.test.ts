import { describe, expect, it } from 'vitest';
import type { Attendance } from './types';
import { computeStreak, dedupeAttendance, type StreakEntry, type StreakToday } from './streak';
import { windowStatus } from './window';

const c = (date: string): StreakEntry => ({ date, status: 'confirmed' });
const p = (date: string): StreakEntry => ({ date, status: 'pending' });
const r = (date: string): StreakEntry => ({ date, status: 'rejected' });
const today = (date: string, phase: StreakToday['phase']): StreakToday => ({ date, phase });

describe('computeStreak', () => {
  it('empty history', () => {
    expect(computeStreak([], today('2026-11-29', 'open'))).toEqual({
      current: 0,
      longest: 0,
      total: 0,
      pendingCount: 0,
    });
  });

  it('counts a run that includes today; pending days count too', () => {
    const rows = [c('2026-11-27'), p('2026-11-28'), p('2026-11-29')];
    expect(computeStreak(rows, today('2026-11-29', 'open'))).toEqual({
      current: 3,
      longest: 3,
      total: 3,
      pendingCount: 2,
    });
  });

  it("keeps yesterday's run alive until today's window closes", () => {
    const rows = [c('2026-11-26'), c('2026-11-27'), c('2026-11-28')];
    expect(computeStreak(rows, today('2026-11-29', 'before')).current).toBe(3);
    expect(computeStreak(rows, today('2026-11-29', 'open')).current).toBe(3);
    expect(computeStreak(rows, today('2026-11-29', 'closed')).current).toBe(0);
    // longest and total are never lost
    expect(computeStreak(rows, today('2026-11-29', 'closed'))).toMatchObject({
      longest: 3,
      total: 3,
    });
  });

  it('a missed yesterday has already broken the run', () => {
    const rows = [c('2026-11-26'), c('2026-11-27')]; // 28th missed
    expect(computeStreak(rows, today('2026-11-29', 'before')).current).toBe(0);
    expect(computeStreak([...rows, c('2026-11-29')], today('2026-11-29', 'open')).current).toBe(1);
  });

  it('attending today after the window closed still counts (e.g. manual add)', () => {
    const rows = [c('2026-11-28'), c('2026-11-29')];
    expect(computeStreak(rows, today('2026-11-29', 'closed')).current).toBe(2);
  });

  it('longest is the best run across gaps', () => {
    const rows = [
      c('2026-11-01'),
      c('2026-11-02'),
      c('2026-11-03'),
      c('2026-11-04'),
      c('2026-11-10'),
      c('2026-11-28'),
      c('2026-11-29'),
    ];
    expect(computeStreak(rows, today('2026-11-29', 'open'))).toEqual({
      current: 2,
      longest: 4,
      total: 7,
      pendingCount: 0,
    });
  });

  it('double scan / duplicate rows on one date count once; confirmed beats pending', () => {
    const rows = [
      p('2026-11-29'),
      c('2026-11-29'),
      p('2026-11-29'),
      p('2026-11-28'),
      p('2026-11-28'),
    ];
    expect(computeStreak(rows, today('2026-11-29', 'open'))).toEqual({
      current: 2,
      longest: 2,
      total: 2,
      pendingCount: 1,
    });
  });

  it('ignores rejected rows and malformed dates', () => {
    const rows = [
      r('2026-11-28'),
      c('2026-11-29'),
      c('2026-13-01'),
      c('2026-02-30'),
      c('29/11/2026'),
      { date: 20261127 as unknown as string, status: 'confirmed' as const },
      { date: '2026-11-27', status: 'excused' as unknown as 'confirmed' },
      null as unknown as StreakEntry,
    ];
    expect(computeStreak(rows, today('2026-11-29', 'open'))).toEqual({
      current: 1,
      longest: 1,
      total: 1,
      pendingCount: 0,
    });
  });

  it('accepts unsorted input', () => {
    const rows = [c('2026-11-29'), c('2026-11-27'), c('2026-11-28')];
    expect(computeStreak(rows, today('2026-11-29', 'open')).current).toBe(3);
  });

  it('runs across month, year and leap-day boundaries', () => {
    const leap = [c('2028-02-28'), c('2028-02-29'), c('2028-03-01')];
    expect(computeStreak(leap, today('2028-03-01', 'open')).current).toBe(3);
    const year = [c('2026-12-31'), c('2027-01-01')];
    expect(computeStreak(year, today('2027-01-02', 'before')).current).toBe(2);
    const gap = [c('2027-02-28'), c('2027-03-01')]; // not a leap year: consecutive
    expect(computeStreak(gap, today('2027-03-01', 'open')).current).toBe(2);
  });

  it('includes a date ahead of today (scan in a zone ahead of the primary mosque)', () => {
    const rows = [c('2026-11-28'), c('2026-11-29'), c('2026-11-30')];
    expect(computeStreak(rows, today('2026-11-29', 'open')).current).toBe(3);
  });

  it('invalid today date gives current 0', () => {
    expect(computeStreak([c('2026-11-29')], today('bad', 'open')).current).toBe(0);
  });

  it('works with windowStatus() from window.ts and full Attendance rows', () => {
    const mosque = { timeZone: 'Africa/Algiers', fajrTime: '05:30' };
    const rows: Attendance[] = ['2026-11-27', '2026-11-28'].map((date, i) => ({
      id: `a${i}`,
      childId: 'k1',
      mosqueId: 'm1',
      date,
      source: 'child_scan',
      scannedAt: `${date}T04:00:00Z`,
      status: 'confirmed',
    }));
    // 29th, 04:00 local: window open, no scan yet → still 2
    expect(
      computeStreak(rows, windowStatus(new Date('2026-11-29T03:00:00Z'), mosque)).current,
    ).toBe(2);
    // 29th, 07:00 local: window closed, no scan → 0
    expect(
      computeStreak(rows, windowStatus(new Date('2026-11-29T06:00:00Z'), mosque)).current,
    ).toBe(0);
  });
});

describe('dedupeAttendance', () => {
  const row = (
    id: string,
    childId: string,
    date: string,
    status: Attendance['status'],
    scannedAt: string,
  ): Attendance => ({ id, childId, mosqueId: 'm1', date, source: 'child_scan', scannedAt, status });

  it('two scans in one window = one attendance (first scan kept)', () => {
    const a = row('a', 'k1', '2026-11-29', 'pending', '2026-11-29T04:00:00Z');
    const b = row('b', 'k1', '2026-11-29', 'pending', '2026-11-29T04:05:00Z');
    expect(dedupeAttendance([a, b])).toEqual([a]);
    expect(dedupeAttendance([b, a])).toEqual([a]);
  });

  it('keeps different children and different dates', () => {
    const a = row('a', 'k1', '2026-11-29', 'pending', '2026-11-29T04:00:00Z');
    const b = row('b', 'k2', '2026-11-29', 'pending', '2026-11-29T04:00:00Z');
    const c2 = row('c', 'k1', '2026-11-28', 'pending', '2026-11-28T04:00:00Z');
    expect(dedupeAttendance([a, b, c2])).toEqual([a, b, c2]);
  });

  it('prefers confirmed > pending > rejected, then earliest scannedAt', () => {
    const rej = row('r', 'k1', '2026-11-29', 'rejected', '2026-11-29T03:00:00Z');
    const pen = row('p', 'k1', '2026-11-29', 'pending', '2026-11-29T03:30:00Z');
    const con = row('c', 'k1', '2026-11-29', 'confirmed', '2026-11-29T04:00:00Z');
    expect(dedupeAttendance([rej, pen, con])).toEqual([con]);
    expect(dedupeAttendance([rej, pen])).toEqual([pen]);
    expect(dedupeAttendance([con, pen, rej])).toEqual([con]);
  });

  it('an unparseable scannedAt loses ties; equal rows keep the first', () => {
    const bad = row('x', 'k1', '2026-11-29', 'pending', 'not a date');
    const good = row('y', 'k1', '2026-11-29', 'pending', '2026-11-29T04:00:00Z');
    expect(dedupeAttendance([bad, good])).toEqual([good]);
    const twin = row('z', 'k1', '2026-11-29', 'pending', '2026-11-29T04:00:00Z');
    expect(dedupeAttendance([good, twin])).toEqual([good]);
  });

  it('unknown status ranks last; input is not mutated; order is preserved', () => {
    const odd = {
      ...row('o', 'k1', '2026-11-29', 'pending', '2026-11-29T03:00:00Z'),
      status: 'x',
    } as unknown as Attendance;
    const pen = row('p', 'k1', '2026-11-29', 'pending', '2026-11-29T05:00:00Z');
    const other = row('q', 'k2', '2026-11-28', 'pending', '2026-11-28T05:00:00Z');
    const input = [odd, other, pen];
    const copy = [...input];
    expect(dedupeAttendance(input)).toEqual([other, pen]);
    expect(input).toEqual(copy);
    expect(dedupeAttendance([])).toEqual([]);
  });
});
