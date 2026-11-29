// Attendance window (docs/CONTRACTS.md "Window", D3): Fajr time 'HH:mm' set by the mosque,
// in the mosque's IANA time zone; window = [fajr - 60 min, fajr + 60 min] in local wall-clock time.
//
// All local-time reading goes through Intl.DateTimeFormat({ timeZone }); there is no DST rule table.
// Time is always a parameter: nothing here reads the current clock.
//
// Attendance date: the local date (mosque zone) of the Fajr whose window contains `nowUtc`.
// Outside any window it is simply the local calendar date. This only differs from the plain local
// date when the window crosses midnight (Fajr before 01:00 or after 23:00), so that one Fajr never
// produces two dates (double-scan rule).
//
// Self-contained: NO imports, so Deno (Supabase Edge Functions) can load this file directly.

export const WINDOW_HALF_MINUTES = 60;
const MINUTES_PER_DAY = 1440;
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/** The part of `Mosque` this module needs (any `Mosque` satisfies it). */
export interface WindowConfig {
  timeZone: string;
  fajrTime: string; // 'HH:mm'
}

export type WindowPhase = 'before' | 'open' | 'closed';

export interface WindowStatus {
  /** Attendance date ('YYYY-MM-DD', mosque zone). */
  date: string;
  /** Position of `nowUtc` relative to the window of that date's Fajr. */
  phase: WindowPhase;
}

const FAJR_RE = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;

/** Minutes after local midnight for 'HH:mm', or null if invalid. */
export function parseFajrTime(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const m = FAJR_RE.exec(value);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(timeZone, f);
  }
  return f;
}

/** True if `timeZone` is an IANA zone known to this runtime's Intl. */
export function isValidTimeZone(timeZone: unknown): boolean {
  if (typeof timeZone !== 'string' || timeZone.length === 0) return false;
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

interface WallClock {
  year: number;
  month: number; // 1-12
  day: number;
  minutes: number; // minutes after local midnight, with seconds as a fraction
  /** Local wall-clock time expressed as if it were UTC, in ms (seconds included). */
  wallMs: number;
}

function wallClock(utcMs: number, timeZone: string): WallClock {
  const parts = formatterFor(timeZone).formatToParts(new Date(utcMs));
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = get('hour') % 24; // some engines print 24 at midnight
  const minute = get('minute');
  const second = get('second');
  return {
    year,
    month,
    day,
    minutes: hour * 60 + minute + second / 60,
    wallMs: Date.UTC(year, month - 1, day, hour, minute, second),
  };
}

function toLocalDate(y: number, m: number, d: number): string {
  // Normalise via Date.UTC (pure calendar arithmetic, no zones involved).
  const t = new Date(Date.UTC(y, m - 1, d));
  const yyyy = String(t.getUTCFullYear()).padStart(4, '0');
  const mm = String(t.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(t.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function parseLocalDate(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return [y, m, d];
}

/** Adds `days` to a 'YYYY-MM-DD' date (calendar arithmetic). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = parseLocalDate(date);
  return toLocalDate(y, m, d + days);
}

function checkInputs(nowUtc: Date, mosque: WindowConfig): { ms: number; fajr: number } {
  const ms = nowUtc instanceof Date ? nowUtc.getTime() : NaN;
  if (!Number.isFinite(ms)) throw new RangeError('nowUtc must be a valid Date');
  const fajr = parseFajrTime(mosque.fajrTime);
  if (fajr === null) throw new RangeError(`invalid fajrTime: ${String(mosque.fajrTime)}`);
  if (!isValidTimeZone(mosque.timeZone)) {
    throw new RangeError(`invalid timeZone: ${String(mosque.timeZone)}`);
  }
  return { ms, fajr };
}

function statusAt(ms: number, fajr: number, timeZone: string): WindowStatus {
  const w = wallClock(ms, timeZone);
  const start = fajr - WINDOW_HALF_MINUTES; // may be < 0 (window starts the evening before)
  const end = fajr + WINDOW_HALF_MINUTES; // may be >= 1440 (window ends after midnight)
  let dayShift = 0;
  let rel = w.minutes; // minutes relative to midnight of the attendance date
  if (start < 0 && w.minutes >= start + MINUTES_PER_DAY) {
    dayShift = 1; // late evening belongs to tomorrow's Fajr
    rel = w.minutes - MINUTES_PER_DAY;
  } else if (end >= MINUTES_PER_DAY && w.minutes <= end - MINUTES_PER_DAY) {
    dayShift = -1; // just after midnight still belongs to yesterday's Fajr
    rel = w.minutes + MINUTES_PER_DAY;
  }
  const phase: WindowPhase = rel < start ? 'before' : rel > end ? 'closed' : 'open';
  return { date: toLocalDate(w.year, w.month, w.day + dayShift), phase };
}

/**
 * Attendance date and window phase for `nowUtc` at `mosque`.
 * Throws RangeError for an invalid Date, fajrTime or timeZone (stored mosque data, not user input).
 */
export function windowStatus(nowUtc: Date, mosque: WindowConfig): WindowStatus {
  const { ms, fajr } = checkInputs(nowUtc, mosque);
  return statusAt(ms, fajr, mosque.timeZone);
}

/** True when local time in `mosque.timeZone` is within [fajr - 60 min, fajr + 60 min] (both ends inclusive). */
export function isInWindow(nowUtc: Date, mosque: WindowConfig): boolean {
  return windowStatus(nowUtc, mosque).phase === 'open';
}

/** The attendance date ('YYYY-MM-DD') in the mosque time zone. */
export function localDateFor(nowUtc: Date, mosque: WindowConfig): string {
  return windowStatus(nowUtc, mosque).date;
}

/**
 * First UTC instant at which the local wall clock reads `targetWallMs` (wall time encoded as UTC ms).
 * Overlap (clock set back): the earlier occurrence. Gap (clock set forward, time does not exist):
 * the first instant after the gap, which is where the local clock first passes the target.
 */
function wallToUtc(targetWallMs: number, timeZone: string): number {
  const offsetAt = (t: number): number => wallClock(t, timeZone).wallMs - t;
  const before = targetWallMs - offsetAt(targetWallMs - MS_PER_DAY);
  const after = targetWallMs - offsetAt(targetWallMs + MS_PER_DAY);
  const valid = [before, after].filter((t) => wallClock(t, timeZone).wallMs === targetWallMs);
  if (valid.length > 0) return Math.min(...valid);
  // Gap: binary-search the transition between the two candidates.
  let lo = Math.min(before, after);
  let hi = Math.max(before, after);
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2 / 1000) * 1000;
    if (wallClock(mid, timeZone).wallMs >= targetWallMs) hi = mid;
    else lo = mid;
  }
  return hi;
}

function windowStartUtc(date: string, fajr: number, timeZone: string): number {
  const [y, m, d] = parseLocalDate(date);
  const wall = Date.UTC(y, m - 1, d) + (fajr - WINDOW_HALF_MINUTES) * MS_PER_MINUTE;
  return wallToUtc(wall, timeZone);
}

/**
 * The next window opening strictly after `nowUtc` (for the mosque-screen countdown).
 * Before today's window: today's opening. During or after it: the next day's opening.
 */
export function nextWindowStart(nowUtc: Date, mosque: WindowConfig): Date {
  const { ms, fajr } = checkInputs(nowUtc, mosque);
  const { date } = statusAt(ms, fajr, mosque.timeZone);
  let start = windowStartUtc(date, fajr, mosque.timeZone);
  if (start <= ms) start = windowStartUtc(addDays(date, 1), fajr, mosque.timeZone);
  // Pathological DST overlap only (window re-opening after the clock is set back).
  if (start <= ms) start = windowStartUtc(addDays(date, 2), fajr, mosque.timeZone);
  return new Date(start);
}
