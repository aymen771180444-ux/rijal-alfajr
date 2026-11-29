// Streak (docs/CONTRACTS.md "Streak", D1) and the one-attendance-per-child-per-date rule.
//
// Self-contained: NO imports (structural types only), so Deno can load this file directly.
// Today's date and window phase come from `windowStatus(nowUtc, primaryMosque)` in window.ts:
//   computeStreak(rows, windowStatus(nowUtc, primaryMosque))

type Status = 'pending' | 'confirmed' | 'rejected';

/** Any `Attendance` satisfies this. */
export interface StreakEntry {
  date: string; // 'YYYY-MM-DD'
  status: Status;
}

/** Today in the child's primary mosque zone (a `WindowStatus` from window.ts satisfies this). */
export interface StreakToday {
  date: string;
  phase: 'before' | 'open' | 'closed';
}

export interface Streak {
  /** Consecutive days ending today (or yesterday while today's window is not closed yet). */
  current: number;
  longest: number;
  /** Distinct counted days (pending or confirmed). */
  total: number;
  /** Counted days whose only non-rejected rows are pending. */
  pendingCount: number;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

function isRealDate(date: string): boolean {
  if (!DATE_RE.test(date)) return false;
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/**
 * A day counts if it has at least one pending or confirmed row (rejected rows are ignored;
 * duplicate rows for the same date count once). Input need not be sorted; malformed dates are ignored.
 * `current` is the run that contains today; if today has no attendance yet and today's window is
 * not closed, the run ending yesterday is kept alive. It drops to 0 only once today's window has
 * closed with no attendance (a missed yesterday has already closed, so it breaks the run).
 */
export function computeStreak(entries: readonly StreakEntry[], today: StreakToday): Streak {
  const counted = new Map<number, boolean>(); // day -> confirmed?
  for (const e of entries) {
    if (!e || (e.status !== 'pending' && e.status !== 'confirmed')) continue;
    if (typeof e.date !== 'string' || !isRealDate(e.date)) continue;
    const day = dayNumber(e.date);
    counted.set(day, counted.get(day) === true || e.status === 'confirmed');
  }

  let pendingCount = 0;
  for (const confirmed of counted.values()) if (!confirmed) pendingCount++;

  const days = [...counted.keys()].sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] === (days[i - 1] as number) + 1 ? run + 1 : 1;
    if (run > longest) longest = run;
  }

  let current = 0;
  if (isRealDate(today.date)) {
    const t = dayNumber(today.date);
    let anchor: number | null = null;
    if (counted.has(t)) anchor = t;
    else if (today.phase !== 'closed' && counted.has(t - 1)) anchor = t - 1;
    if (anchor !== null) {
      // Walk back from the anchor, and forward too (dates recorded in a zone ahead of the primary one).
      let lo = anchor;
      while (counted.has(lo - 1)) lo--;
      let hi = anchor;
      while (counted.has(hi + 1)) hi++;
      current = hi - lo + 1;
    }
  }

  return { current, longest, total: counted.size, pendingCount };
}

/** Rows that `dedupeAttendance` needs (any `Attendance` satisfies this). */
export interface DedupeRow {
  childId: string;
  date: string;
  status: Status;
  scannedAt: string; // ISO UTC
}

const STATUS_RANK: Record<Status, number> = { confirmed: 0, pending: 1, rejected: 2 };

function scannedMs(row: DedupeRow): number {
  const t = Date.parse(row.scannedAt);
  return Number.isNaN(t) ? Number.POSITIVE_INFINITY : t;
}

/**
 * One attendance per (childId, date): a second scan the same day is a no-op.
 * Keeps, per pair, the best row: confirmed > pending > rejected, then earliest `scannedAt`,
 * then first in input. Returns kept rows in their original input order. Does not mutate input.
 */
export function dedupeAttendance<T extends DedupeRow>(rows: readonly T[]): T[] {
  const best = new Map<string, { row: T; index: number }>();
  rows.forEach((row, index) => {
    const key = `${row.childId}\u0000${row.date}`;
    const prev = best.get(key);
    if (!prev || isBetter(row, prev.row)) best.set(key, { row, index });
  });
  return [...best.values()].sort((a, b) => a.index - b.index).map((v) => v.row);
}

function isBetter(a: DedupeRow, b: DedupeRow): boolean {
  const ra = STATUS_RANK[a.status] ?? 3;
  const rb = STATUS_RANK[b.status] ?? 3;
  if (ra !== rb) return ra < rb;
  return scannedMs(a) < scannedMs(b);
}
