// Attendance window (docs/CONTRACTS.md "Window", D3, D35): the Fajr of each local date (fixed 'HH:mm' or
// computed daily, see fajr.ts) in the mosque's IANA time zone; window = [fajr - 60 min, fajr + 60 min] in
// local wall-clock time. Every function uses the Fajr of the date it evaluates.
//
// All local-time reading goes through Intl.DateTimeFormat({ timeZone }); there is no DST rule table.
// Time is always a parameter: nothing here reads the current clock.
//
// Attendance date: the local date (mosque zone) of the Fajr whose window contains `nowUtc`.
// Outside any window it is simply the local calendar date. This only differs from the plain local
// date when the window crosses midnight (Fajr before 01:00 or after 23:00), so that one Fajr never
// produces two dates (double-scan rule).
//
// Only import: ./fajr.ts (itself import-free). The explicit .ts extension lets Deno (Supabase Edge
// Functions) and Node load this file directly.
import { fajrMinutesOn, type FajrConfig } from './fajr.ts';

export const WINDOW_HALF_MINUTES = 60;
const MINUTES_PER_DAY = 1440;
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/**
 * The part of `Mosque` this module needs (any `Mosque` satisfies it). `{ timeZone, fajrTime }` alone is a
 * fixed daily Fajr, exactly as before C-08.
 */
export type WindowConfig = FajrConfig;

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

function checkInputs(nowUtc: Date, mosque: WindowConfig): number {
  const ms = nowUtc instanceof Date ? nowUtc.getTime() : NaN;
  if (!Number.isFinite(ms)) throw new RangeError('nowUtc must be a valid Date');
  if (!isValidTimeZone(mosque.timeZone)) {
    throw new RangeError(`invalid timeZone: ${String(mosque.timeZone)}`);
  }
  return ms;
}

function statusAt(ms: number, mosque: WindowConfig): WindowStatus {
  const w = wallClock(ms, mosque.timeZone);
  const today = toLocalDate(w.year, w.month, w.day);
  // Windows of yesterday's, today's and tomorrow's Fajr, in minutes after today's local midnight.
  // A window reaches into today only when its Fajr is within an hour of midnight (D29).
  let best: { date: string; distance: number } | null = null;
  let todayFajr = 0;
  for (const shift of [0, -1, 1]) {
    const date = shift === 0 ? today : addDays(today, shift);
    const fajr = fajrMinutesOn(date, mosque) + shift * MINUTES_PER_DAY;
    if (shift === 0) todayFajr = fajr;
    const distance = Math.abs(w.minutes - fajr);
    if (distance <= WINDOW_HALF_MINUTES && (best === null || distance < best.distance)) {
      best = { date, distance };
    }
  }
  if (best) return { date: best.date, phase: 'open' };
  // Outside every window: the plain local date, before or after today's window.
  return { date: today, phase: w.minutes < todayFajr - WINDOW_HALF_MINUTES ? 'before' : 'closed' };
}

/**
 * Attendance date and window phase for `nowUtc` at `mosque`.
 * Throws RangeError for an invalid Date or invalid stored mosque data (timeZone, fajrTime, or the daily
 * Fajr settings: lat/lng, fajrMethod, fajrOffsetMin, fajrMode).
 */
export function windowStatus(nowUtc: Date, mosque: WindowConfig): WindowStatus {
  return statusAt(checkInputs(nowUtc, mosque), mosque);
}

/**
 * True when local time in `mosque.timeZone` is within [fajr - 60 min, fajr + 60 min] (both ends inclusive)
 * of the Fajr of the date being evaluated.
 */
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

function windowStartUtc(date: string, mosque: WindowConfig): number {
  const [y, m, d] = parseLocalDate(date);
  const fajr = fajrMinutesOn(date, mosque);
  const wall = Date.UTC(y, m - 1, d) + (fajr - WINDOW_HALF_MINUTES) * MS_PER_MINUTE;
  return wallToUtc(wall, mosque.timeZone);
}

/**
 * The next window opening strictly after `nowUtc` (for the mosque-screen countdown).
 * Before today's window: today's opening. During or after it: the next day's opening (with that day's Fajr).
 */
export function nextWindowStart(nowUtc: Date, mosque: WindowConfig): Date {
  const ms = checkInputs(nowUtc, mosque);
  const { date } = statusAt(ms, mosque);
  let start = windowStartUtc(date, mosque);
  if (start <= ms) start = windowStartUtc(addDays(date, 1), mosque);
  // Pathological DST overlap only (window re-opening after the clock is set back).
  if (start <= ms) start = windowStartUtc(addDays(date, 2), mosque);
  return new Date(start);
}
