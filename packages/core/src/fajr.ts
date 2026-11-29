// Daily Fajr time (docs/CONTRACTS.md "Daily Fajr", D35).
//
// A mosque is either `fajrMode: 'fixed'` (the stored 'HH:mm' every day, as before) or `'auto'`: Fajr is
// computed for every local date from lat/lng with a twilight angle chosen by method, rounded to the
// minute, plus the imam's offset (−30…+60 min). A config without `fajrMode` is 'fixed' (backward
// compatible with `{ timeZone, fajrTime }`).
//
// Astronomy: NOAA / Meeus low-precision solar position (declination + equation of time), evaluated at
// the event time itself (3 fixed-point iterations), which is accurate to well under a minute for
// populated latitudes. Longitudes are east-positive.
//
// High latitudes (D35, "no astronomical Fajr in summer"): Fajr is never earlier than
// sunrise − portion × night, where night = sunset of the previous day → sunrise, and portion is 1/7 above
// 48° latitude ("one seventh of the night") and 1/2 elsewhere (only matters if twilight never ends).
// MoonsightingCommittee uses its own seasonal rule instead (as in the `adhan` reference library).
// When the sun neither rises nor sets that day (polar day/night) the stored `fajrTime` is used.
//
// Time is always a parameter; nothing here reads the clock. Self-contained: NO imports, so Deno
// (Supabase Edge Functions) can load this file directly.

export type FajrMode = 'auto' | 'fixed';

/** Twilight angle (degrees below the horizon) for Fajr, per calculation method. */
export const FAJR_METHODS = {
  MWL: 18,
  ISNA: 15,
  Egypt: 19.5,
  UmmAlQura: 18.5,
  Karachi: 18,
  Dubai: 18.2,
  Kuwait: 18,
  Qatar: 18,
  Singapore: 20,
  Turkey: 18,
  Morocco: 19,
  Algeria: 18,
  Tunisia: 18,
  France: 12,
  MoonsightingCommittee: 18,
} as const;

export type FajrMethod = keyof typeof FAJR_METHODS;

export const FAJR_OFFSET_MIN = -30;
export const FAJR_OFFSET_MAX = 60;

/**
 * What the Fajr computation needs (any `Mosque` satisfies it). Only `timeZone` and `fajrTime` are
 * required: without `fajrMode` the config is 'fixed'.
 */
export interface FajrConfig {
  timeZone: string; // IANA
  fajrTime: string; // 'HH:mm': the Fajr in 'fixed' mode; polar-day fallback in 'auto' mode
  fajrMode?: FajrMode;
  lat?: number;
  lng?: number;
  fajrMethod?: string; // a FajrMethod; defaults to 'MWL' (the database default)
  fajrOffsetMin?: number; // integer −30…+60, 'auto' only; defaults to 0
}

const COUNTRY_METHOD: Record<string, FajrMethod> = {
  SA: 'UmmAlQura',
  EG: 'Egypt',
  SY: 'Egypt',
  LB: 'Egypt',
  IQ: 'Egypt',
  SD: 'Egypt',
  LY: 'Egypt',
  YE: 'Egypt',
  MA: 'Morocco',
  DZ: 'Algeria',
  TN: 'Tunisia',
  TR: 'Turkey',
  PK: 'Karachi',
  IN: 'Karachi',
  BD: 'Karachi',
  US: 'ISNA',
  CA: 'ISNA',
  AE: 'Dubai',
  KW: 'Kuwait',
  QA: 'Qatar',
  BH: 'Qatar',
  OM: 'Qatar',
  SG: 'Singapore',
  MY: 'Singapore',
  ID: 'Singapore',
  BN: 'Singapore',
  FR: 'France',
  GB: 'MoonsightingCommittee',
  IE: 'MoonsightingCommittee',
};

/** True for a known calculation method name. */
export function isFajrMethod(value: unknown): value is FajrMethod {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(FAJR_METHODS, value);
}

/** The usual method for an ISO 3166-1 alpha-2 country code; 'MWL' for any other country. */
export function defaultMethodFor(country: unknown): FajrMethod {
  if (typeof country !== 'string') return 'MWL';
  return COUNTRY_METHOD[country.trim().toUpperCase()] ?? 'MWL';
}

// ---------------------------------------------------------------------------------------------------
// Astronomy
// ---------------------------------------------------------------------------------------------------

const RAD = Math.PI / 180;
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;
const SUNRISE_ALTITUDE = -50 / 60; // refraction + solar semi-diameter
const HIGH_LATITUDE = 48; // above it: "one seventh of the night"
const MOONSIGHTING_HIGH_LATITUDE = 55;

interface SunAt {
  decl: number; // declination, degrees
  eqt: number; // equation of time, minutes
}

/** NOAA solar declination and equation of time at Julian day `jd`. */
function sunAt(jd: number): SunAt {
  const t = (jd - 2451545) / 36525;
  const l0 = (((280.46646 + t * (36000.76983 + 0.0003032 * t)) % 360) + 360) % 360;
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const mr = m * RAD;
  const c =
    Math.sin(mr) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * mr) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * mr) * 0.000289;
  const omega = (125.04 - 1934.136 * t) * RAD;
  const lambda = (l0 + c - 0.00569 - 0.00478 * Math.sin(omega)) * RAD;
  const eps0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const eps = (eps0 + 0.00256 * Math.cos(omega)) * RAD;
  const decl = Math.asin(Math.sin(eps) * Math.sin(lambda)) / RAD;
  const y = Math.tan(eps / 2) ** 2;
  const l0r = l0 * RAD;
  const eqt =
    (4 / RAD) *
    (y * Math.sin(2 * l0r) -
      2 * e * Math.sin(mr) +
      4 * e * y * Math.sin(mr) * Math.cos(2 * l0r) -
      0.5 * y * y * Math.sin(4 * l0r) -
      1.25 * e * e * Math.sin(2 * mr));
  return { decl, eqt };
}

/**
 * UTC instant (ms) at which the sun is at `altitude` degrees, before (morning) or after (evening) the
 * solar noon of the UTC calendar day starting at `dayStartMs`. NaN when it never reaches that altitude.
 */
function sunEventMs(
  dayStartMs: number,
  lat: number,
  lng: number,
  altitude: number,
  morning: boolean,
): number {
  const jd0 = dayStartMs / MS_PER_DAY + 2440587.5;
  const phi = lat * RAD;
  let minutes = 720 - 4 * lng; // first guess: solar noon
  for (let i = 0; i < 3; i++) {
    const { decl, eqt } = sunAt(jd0 + minutes / 1440);
    const d = decl * RAD;
    const cosH =
      (Math.sin(altitude * RAD) - Math.sin(phi) * Math.sin(d)) / (Math.cos(phi) * Math.cos(d));
    if (!(cosH >= -1 && cosH <= 1)) return NaN;
    const h = Math.acos(cosH) / RAD;
    minutes = 720 - 4 * lng - eqt + (morning ? -4 * h : 4 * h);
  }
  return dayStartMs + minutes * MS_PER_MINUTE;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** MoonsightingCommittee (Khalid Shaukat) season-adjusted Fajr: minutes before sunrise. */
function moonsightingMinutes(lat: number, year: number, dayOfYear: number): number {
  const a = 75 + (28.65 / 55) * Math.abs(lat);
  const b = 75 + (19.44 / 55) * Math.abs(lat);
  const c = 75 + (32.74 / 55) * Math.abs(lat);
  const d = 75 + (48.1 / 55) * Math.abs(lat);
  const daysInYear = isLeapYear(year) ? 366 : 365;
  let dyy: number;
  if (lat >= 0) {
    dyy = dayOfYear + 10;
    if (dyy >= daysInYear) dyy -= daysInYear;
  } else {
    dyy = dayOfYear - (isLeapYear(year) ? 173 : 172);
    if (dyy < 0) dyy += daysInYear;
  }
  if (dyy < 91) return a + ((b - a) / 91) * dyy;
  if (dyy < 137) return b + ((c - b) / 46) * (dyy - 91);
  if (dyy < 183) return c + ((d - c) / 46) * (dyy - 137);
  if (dyy < 229) return d + ((c - d) / 46) * (dyy - 183);
  if (dyy < 275) return c + ((b - c) / 46) * (dyy - 229);
  return b + ((a - b) / 91) * (dyy - 275);
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** UTC ms of 00:00 on a 'YYYY-MM-DD' calendar date, or null if it is not a real date. */
function dateStartMs(localDate: unknown): number | null {
  if (typeof localDate !== 'string') return null;
  const m = DATE_RE.exec(localDate);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const ms = Date.UTC(y, mo - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    return null;
  }
  return ms;
}

const solarCache = new Map<string, number | null>();
const SOLAR_CACHE_MAX = 512;

/**
 * Astronomical Fajr (UTC ms, not rounded) of the solar day of calendar date `localDate` at lat/lng
 * with `method`, after the high-latitude rule. Null when the sun neither rises nor sets around it.
 * Throws RangeError for an invalid date, coordinates or method.
 */
export function solarFajrUtc(
  localDate: string,
  lat: number,
  lng: number,
  method: string,
): number | null {
  const day = dateStartMs(localDate);
  if (day === null) throw new RangeError(`invalid date: ${String(localDate)}`);
  if (typeof lat !== 'number' || !(lat >= -90 && lat <= 90)) {
    throw new RangeError(`invalid lat: ${String(lat)}`);
  }
  if (typeof lng !== 'number' || !(lng >= -180 && lng <= 180)) {
    throw new RangeError(`invalid lng: ${String(lng)}`);
  }
  if (!isFajrMethod(method)) throw new RangeError(`invalid fajrMethod: ${String(method)}`);

  const key = `${day}|${lat}|${lng}|${method}`;
  const cached = solarCache.get(key);
  if (cached !== undefined) return cached;

  let result: number | null = null;
  const sunrise = sunEventMs(day, lat, lng, SUNRISE_ALTITUDE, true);
  const sunsetBefore = sunEventMs(day - MS_PER_DAY, lat, lng, SUNRISE_ALTITUDE, false);
  if (Number.isFinite(sunrise) && Number.isFinite(sunsetBefore)) {
    const night = sunrise - sunsetBefore;
    let fajr = sunEventMs(day, lat, lng, -FAJR_METHODS[method], true);
    let safe: number;
    if (method === 'MoonsightingCommittee') {
      if (lat >= MOONSIGHTING_HIGH_LATITUDE) fajr = sunrise - night / 7;
      const year = new Date(day).getUTCFullYear();
      const dayOfYear = Math.round((day - Date.UTC(year, 0, 1)) / MS_PER_DAY) + 1;
      safe = sunrise - Math.round(moonsightingMinutes(lat, year, dayOfYear) * 60) * 1000;
    } else {
      const portion = Math.abs(lat) > HIGH_LATITUDE ? 1 / 7 : 1 / 2;
      safe = sunrise - portion * night;
    }
    result = Number.isNaN(fajr) || safe > fajr ? safe : fajr;
  }

  if (solarCache.size >= SOLAR_CACHE_MAX) solarCache.clear();
  solarCache.set(key, result);
  return result;
}

// ---------------------------------------------------------------------------------------------------
// Local time
// ---------------------------------------------------------------------------------------------------

const FAJR_RE = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;

function parseHHmm(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const m = FAJR_RE.exec(value);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      throw new RangeError(`invalid timeZone: ${String(timeZone)}`);
    }
    formatterCache.set(timeZone, f);
  }
  return f;
}

/** Local wall-clock time of `utcMs` in `timeZone`, encoded as if it were UTC (minute precision). */
function wallMs(utcMs: number, timeZone: string): number {
  const parts = formatterFor(timeZone).formatToParts(new Date(utcMs));
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'));
}

function formatHHmm(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function checkOffset(value: unknown): number {
  if (value === undefined || value === null) return 0;
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < FAJR_OFFSET_MIN ||
    value > FAJR_OFFSET_MAX
  ) {
    throw new RangeError(`invalid fajrOffsetMin: ${String(value)}`);
  }
  return value;
}

/** Computed Fajr of `localDate` without the imam offset, in minutes after local midnight; null if polar. */
function autoMinutes(localDate: string, cfg: FajrConfig): number | null {
  const method = cfg.fajrMethod ?? 'MWL';
  const utc = solarFajrUtc(localDate, cfg.lat as number, cfg.lng as number, method);
  if (utc === null) return null;
  const rounded = Math.round(utc / MS_PER_MINUTE) * MS_PER_MINUTE;
  const day = dateStartMs(localDate) as number;
  return (wallMs(rounded, cfg.timeZone) - day) / MS_PER_MINUTE;
}

/**
 * Fajr of `localDate` ('YYYY-MM-DD', mosque zone) in minutes after that date's local midnight.
 * Normally 0…1439; in 'auto' mode it can fall outside that range only when the mosque's longitude is far
 * from its zone's meridian (the Fajr then belongs to the neighbouring local date).
 * Throws RangeError for invalid stored data (date, fajrTime, timeZone, coordinates, method, offset).
 */
export function fajrMinutesOn(localDate: string, cfg: FajrConfig): number {
  if (dateStartMs(localDate) === null) throw new RangeError(`invalid date: ${String(localDate)}`);
  const fixed = parseHHmm(cfg.fajrTime);
  const mode = cfg.fajrMode ?? 'fixed';
  if (mode === 'fixed') {
    if (fixed === null) throw new RangeError(`invalid fajrTime: ${String(cfg.fajrTime)}`);
    return fixed;
  }
  if (mode !== 'auto') throw new RangeError(`invalid fajrMode: ${String(mode)}`);
  const offset = checkOffset(cfg.fajrOffsetMin);
  const computed = autoMinutes(localDate, cfg);
  if (computed !== null) return computed + offset;
  // Polar day or night: no sunrise/sunset, so no computed Fajr. Use the stored time.
  if (fixed === null) throw new RangeError(`invalid fajrTime: ${String(cfg.fajrTime)}`);
  return fixed;
}

/** Fajr of `localDate` as 'HH:mm' in the mosque time zone ('fixed': `fajrTime`; 'auto': computed + offset). */
export function fajrTimeOn(localDate: string, cfg: FajrConfig): string {
  return formatHHmm(fajrMinutesOn(localDate, cfg));
}

/**
 * D35 registration helper: the offset that makes the 'auto' Fajr of `localDate` equal `fajrTime`
 * ('HH:mm' typed or confirmed by the imam). Null when the difference is outside −30…+60 minutes, the
 * time or the config is invalid, or no Fajr can be computed (then the mosque should use 'fixed').
 */
export function fajrOffsetFor(localDate: string, cfg: FajrConfig, fajrTime: string): number | null {
  const wanted = parseHHmm(fajrTime);
  if (wanted === null) return null;
  let computed: number | null;
  try {
    computed = autoMinutes(localDate, cfg);
  } catch {
    return null;
  }
  if (computed === null) return null;
  // Nearest difference on the 24-hour clock, in [−720, 720).
  const diff = ((((wanted - computed) % 1440) + 1440 + 720) % 1440) - 720;
  return diff >= FAJR_OFFSET_MIN && diff <= FAJR_OFFSET_MAX ? diff : null;
}
