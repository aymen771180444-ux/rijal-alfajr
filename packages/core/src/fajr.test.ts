import { describe, expect, it } from 'vitest';
// Reference implementation, dev-only (never imported by non-test code).
import { CalculationMethod, Coordinates, HighLatitudeRule, PrayerTimes } from 'adhan';
import {
  defaultMethodFor,
  FAJR_METHODS,
  fajrMinutesOn,
  fajrOffsetFor,
  fajrTimeOn,
  isFajrMethod,
  solarFajrUtc,
  type FajrConfig,
  type FajrMethod,
} from './fajr';

const TOLERANCE_MIN = 2;

interface City {
  name: string;
  lat: number;
  lng: number;
  timeZone: string;
  method: FajrMethod;
}

const CITIES: City[] = [
  { name: 'Algiers', lat: 36.7538, lng: 3.0588, timeZone: 'Africa/Algiers', method: 'Algeria' },
  { name: 'Riyadh', lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', method: 'UmmAlQura' },
  { name: 'Cairo', lat: 30.0444, lng: 31.2357, timeZone: 'Africa/Cairo', method: 'Egypt' },
  { name: 'Sanaa', lat: 15.3694, lng: 44.191, timeZone: 'Asia/Aden', method: 'Egypt' },
  { name: 'Rabat', lat: 34.0209, lng: -6.8416, timeZone: 'Africa/Casablanca', method: 'Morocco' },
  { name: 'Istanbul', lat: 41.0082, lng: 28.9784, timeZone: 'Europe/Istanbul', method: 'Turkey' },
  { name: 'Karachi', lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi', method: 'Karachi' },
  { name: 'Jakarta', lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta', method: 'Singapore' },
  { name: 'Paris', lat: 48.8566, lng: 2.3522, timeZone: 'Europe/Paris', method: 'France' },
  {
    name: 'London',
    lat: 51.5074,
    lng: -0.1278,
    timeZone: 'Europe/London',
    method: 'MoonsightingCommittee',
  },
  { name: 'New York', lat: 40.7128, lng: -74.006, timeZone: 'America/New_York', method: 'ISNA' },
  { name: 'Toronto', lat: 43.6532, lng: -79.3832, timeZone: 'America/Toronto', method: 'ISNA' },
  // Extra coverage for the remaining methods.
  { name: 'Dubai', lat: 25.2048, lng: 55.2708, timeZone: 'Asia/Dubai', method: 'Dubai' },
  { name: 'Kuwait', lat: 29.3759, lng: 47.9774, timeZone: 'Asia/Kuwait', method: 'Kuwait' },
  { name: 'Doha', lat: 25.2854, lng: 51.531, timeZone: 'Asia/Qatar', method: 'Qatar' },
  { name: 'Tunis', lat: 36.8065, lng: 10.1815, timeZone: 'Africa/Tunis', method: 'Tunisia' },
  { name: 'Mecca MWL', lat: 21.3891, lng: 39.8579, timeZone: 'Asia/Riyadh', method: 'MWL' },
];

const DATES = ['2026-03-20', '2026-06-21', '2026-09-23', '2026-12-21']; // equinoxes + solstices

/** adhan parameters equivalent to our method (same angle; adhan's recommended high-latitude rule). */
function adhanParams(method: FajrMethod, coords: Coordinates) {
  const builtIn: Partial<Record<FajrMethod, () => ReturnType<typeof CalculationMethod.Other>>> = {
    MWL: CalculationMethod.MuslimWorldLeague,
    ISNA: CalculationMethod.NorthAmerica,
    Egypt: CalculationMethod.Egyptian,
    UmmAlQura: CalculationMethod.UmmAlQura,
    Karachi: CalculationMethod.Karachi,
    Dubai: CalculationMethod.Dubai,
    Kuwait: CalculationMethod.Kuwait,
    Qatar: CalculationMethod.Qatar,
    Singapore: CalculationMethod.Singapore,
    Turkey: CalculationMethod.Turkey,
    MoonsightingCommittee: CalculationMethod.MoonsightingCommittee,
  };
  const make = builtIn[method];
  const params = make ? make() : CalculationMethod.Other();
  if (!make) params.fajrAngle = FAJR_METHODS[method];
  expect(params.fajrAngle).toBe(FAJR_METHODS[method]);
  params.highLatitudeRule = HighLatitudeRule.recommended(coords);
  return params;
}

function hhmmIn(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

function adhanFajr(city: City, date: string, rule?: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const coords = new Coordinates(city.lat, city.lng);
  const params = adhanParams(city.method, coords);
  if (rule) params.highLatitudeRule = rule as typeof params.highLatitudeRule;
  // adhan reads the calendar date from the Date's local components.
  return hhmmIn(new PrayerTimes(coords, new Date(y, m - 1, d), params).fajr, city.timeZone);
}

const toMin = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
/** Signed difference a − b in minutes on a 24-hour clock. */
const diffMin = (a: string, b: string): number => ((toMin(a) - toMin(b) + 1440 + 720) % 1440) - 720;

const auto = (c: City, extra: Partial<FajrConfig> = {}): FajrConfig => ({
  timeZone: c.timeZone,
  fajrTime: '05:00',
  fajrMode: 'auto',
  lat: c.lat,
  lng: c.lng,
  fajrMethod: c.method,
  ...extra,
});

let maxDeviation = 0;

describe('auto Fajr matches the adhan reference within ±2 min', () => {
  for (const city of CITIES) {
    it(`${city.name} (${city.method}) on solstices and equinoxes`, () => {
      for (const date of DATES) {
        const d = Math.abs(diffMin(fajrTimeOn(date, auto(city)), adhanFajr(city, date)));
        maxDeviation = Math.max(maxDeviation, d);
        expect(d, `${city.name} ${date}`).toBeLessThanOrEqual(TOLERANCE_MIN);
      }
    });
  }

  it('every 5th day of 2026 for every city', () => {
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 5 * 86_400_000) {
      const date = new Date(t).toISOString().slice(0, 10);
      for (const city of CITIES) {
        const d = Math.abs(diffMin(fajrTimeOn(date, auto(city)), adhanFajr(city, date)));
        maxDeviation = Math.max(maxDeviation, d);
        expect(d, `${city.name} ${date}`).toBeLessThanOrEqual(TOLERANCE_MIN);
      }
    }
    // Observed: never more than 1 minute (rounding).
    expect(maxDeviation).toBeLessThanOrEqual(1);
  });

  it('southern hemisphere and far north with the Moonsighting Committee rule', () => {
    const capeTown: City = {
      name: 'Cape Town',
      lat: -33.9249,
      lng: 18.4241,
      timeZone: 'Africa/Johannesburg',
      method: 'MoonsightingCommittee',
    };
    const edinburgh: City = {
      name: 'Edinburgh',
      lat: 55.9533,
      lng: -3.1883,
      timeZone: 'Europe/London',
      method: 'MoonsightingCommittee',
    };
    for (const city of [capeTown, edinburgh]) {
      for (const date of [...DATES, '2028-02-29', '2028-12-31']) {
        const d = Math.abs(diffMin(fajrTimeOn(date, auto(city)), adhanFajr(city, date)));
        expect(d, `${city.name} ${date}`).toBeLessThanOrEqual(TOLERANCE_MIN);
      }
    }
  });
});

describe('high latitudes', () => {
  const oslo: City = {
    name: 'Oslo',
    lat: 59.9139,
    lng: 10.7522,
    timeZone: 'Europe/Oslo',
    method: 'MWL',
  };

  it('Oslo in June has no 18° twilight: one seventh of the night before sunrise', () => {
    for (const date of ['2026-06-01', '2026-06-21', '2026-06-30']) {
      const mine = fajrTimeOn(date, auto(oslo));
      const ref = adhanFajr(oslo, date, HighLatitudeRule.SeventhOfTheNight);
      expect(Math.abs(diffMin(mine, ref)), date).toBeLessThanOrEqual(TOLERANCE_MIN);
      // Sunrise in Oslo on these days is ~03:53 CEST and the night ~5.5 h: Fajr ~47 min earlier.
      expect(toMin(mine)).toBeGreaterThan(toMin('02:55'));
      expect(toMin(mine)).toBeLessThan(toMin('03:20'));
    }
  });

  it('Oslo in winter uses the astronomical 18° time (the seventh rule does not apply)', () => {
    const mine = fajrTimeOn('2026-12-21', auto(oslo));
    expect(Math.abs(diffMin(mine, adhanFajr(oslo, '2026-12-21')))).toBeLessThanOrEqual(1);
  });

  it('polar day and polar night (no sunrise or sunset) fall back to the stored fajrTime', () => {
    const tromso: FajrConfig = {
      timeZone: 'Europe/Oslo',
      fajrTime: '02:15',
      fajrMode: 'auto',
      lat: 69.6492,
      lng: 18.9553,
      fajrMethod: 'MWL',
      fajrOffsetMin: 10,
    };
    expect(solarFajrUtc('2026-06-21', 69.6492, 18.9553, 'MWL')).toBeNull();
    expect(fajrTimeOn('2026-06-21', tromso)).toBe('02:15');
    expect(fajrTimeOn('2026-12-21', tromso)).toBe('02:15');
    expect(() => fajrTimeOn('2026-06-21', { ...tromso, fajrTime: 'x' })).toThrow(RangeError);
    // Same place in March has a real Fajr (offset applied).
    expect(fajrTimeOn('2026-03-20', tromso)).not.toBe('02:15');
  });
});

describe('DST days follow the local clock', () => {
  const ny = CITIES.find((c) => c.name === 'New York')!;
  const paris = CITIES.find((c) => c.name === 'Paris')!;

  it('New York spring forward / fall back', () => {
    for (const date of ['2026-03-07', '2026-03-08', '2026-10-31', '2026-11-01']) {
      expect(
        Math.abs(diffMin(fajrTimeOn(date, auto(ny)), adhanFajr(ny, date))),
      ).toBeLessThanOrEqual(1);
    }
    // The clock jumps one hour; Fajr itself moves ~1-2 min a day.
    const spring = diffMin(fajrTimeOn('2026-03-08', auto(ny)), fajrTimeOn('2026-03-07', auto(ny)));
    expect(spring).toBeGreaterThanOrEqual(57);
    expect(spring).toBeLessThanOrEqual(60);
    const fall = diffMin(fajrTimeOn('2026-11-01', auto(ny)), fajrTimeOn('2026-10-31', auto(ny)));
    expect(fall).toBeGreaterThanOrEqual(-60);
    expect(fall).toBeLessThanOrEqual(-58);
  });

  it('Paris spring forward / fall back', () => {
    for (const date of ['2026-03-28', '2026-03-29', '2026-10-24', '2026-10-25']) {
      expect(
        Math.abs(diffMin(fajrTimeOn(date, auto(paris)), adhanFajr(paris, date))),
      ).toBeLessThanOrEqual(1);
    }
  });
});

describe('modes, offset and validation', () => {
  const algiers = CITIES[0]!;

  it('fixed mode (and a config without fajrMode) returns fajrTime unchanged', () => {
    expect(fajrTimeOn('2026-06-21', { timeZone: 'Africa/Algiers', fajrTime: '05:30' })).toBe(
      '05:30',
    );
    expect(
      fajrTimeOn('2026-06-21', {
        ...auto(algiers),
        fajrMode: 'fixed',
        fajrTime: '04:10',
        fajrOffsetMin: 99,
      }),
    ).toBe('04:10');
    expect(fajrMinutesOn('2026-06-21', { timeZone: 'X/Y', fajrTime: '00:00' })).toBe(0);
  });

  it('auto mode adds the imam offset after rounding', () => {
    const base = toMin(fajrTimeOn('2026-06-21', auto(algiers)));
    for (const off of [-30, -1, 0, 7, 60]) {
      expect(toMin(fajrTimeOn('2026-06-21', auto(algiers, { fajrOffsetMin: off })))).toBe(
        base + off,
      );
    }
    expect(
      fajrMinutesOn('2026-06-21', auto(algiers, { fajrOffsetMin: null as unknown as number })),
    ).toBe(base);
  });

  it('defaults the method to MWL', () => {
    const mwl = fajrTimeOn('2026-06-21', auto(algiers, { fajrMethod: 'MWL' }));
    expect(fajrTimeOn('2026-06-21', auto(algiers, { fajrMethod: undefined }))).toBe(mwl);
  });

  it('wider angles give earlier Fajr', () => {
    const at = (method: FajrMethod) =>
      toMin(fajrTimeOn('2026-03-20', auto(algiers, { fajrMethod: method })));
    expect(at('Singapore')).toBeLessThan(at('Egypt'));
    expect(at('Egypt')).toBeLessThan(at('MWL'));
    expect(at('MWL')).toBeLessThan(at('ISNA'));
    expect(at('ISNA')).toBeLessThan(at('France'));
  });

  it('a longitude far from the zone meridian can give minutes outside 0..1439', () => {
    const odd: FajrConfig = {
      timeZone: 'Etc/GMT+12', // UTC−12
      fajrTime: '05:00',
      fajrMode: 'auto',
      lat: 0,
      lng: 180,
      fajrMethod: 'MWL',
    };
    const minutes = fajrMinutesOn('2026-03-20', odd);
    expect(minutes).toBeLessThan(0); // the solar day's Fajr falls on the previous local date
    expect(toMin(fajrTimeOn('2026-03-20', odd))).toBe(minutes + 1440);
  });

  it('throws RangeError for invalid stored data', () => {
    const bad: [string, Partial<FajrConfig>][] = [
      ['lat', { lat: 91 }],
      ['lat NaN', { lat: NaN }],
      ['lat missing', { lat: undefined }],
      ['lng', { lng: -181 }],
      ['method', { fajrMethod: 'Mars' }],
      ['offset high', { fajrOffsetMin: 61 }],
      ['offset low', { fajrOffsetMin: -31 }],
      ['offset fraction', { fajrOffsetMin: 1.5 }],
      ['offset string', { fajrOffsetMin: '5' as unknown as number }],
      ['mode', { fajrMode: 'manual' as 'auto' }],
      ['zone', { timeZone: 'Mars/Olympus' }],
    ];
    for (const [name, patch] of bad) {
      expect(() => fajrTimeOn('2026-06-21', auto(algiers, patch)), name).toThrow(RangeError);
    }
    for (const date of ['2026-02-30', '2026-6-21', '', 20260621 as unknown as string]) {
      expect(() => fajrTimeOn(date, auto(algiers)), String(date)).toThrow(RangeError);
      expect(() => solarFajrUtc(date, 1, 1, 'MWL')).toThrow(RangeError);
    }
    expect(() => fajrTimeOn('2026-06-21', { timeZone: 'UTC', fajrTime: '24:00' })).toThrow(
      RangeError,
    );
  });
});

describe('defaultMethodFor / isFajrMethod', () => {
  it('maps countries to their usual method', () => {
    const expected: Record<string, FajrMethod> = {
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
      FR: 'France',
      GB: 'MoonsightingCommittee',
      IE: 'MoonsightingCommittee',
      ID: 'Singapore',
      MY: 'Singapore',
      SG: 'Singapore',
      DE: 'MWL',
      NG: 'MWL',
    };
    for (const [country, method] of Object.entries(expected)) {
      expect(defaultMethodFor(country), country).toBe(method);
    }
    expect(defaultMethodFor(' dz ')).toBe('Algeria');
    expect(defaultMethodFor('')).toBe('MWL');
    expect(defaultMethodFor(undefined)).toBe('MWL');
    expect(defaultMethodFor('toString')).toBe('MWL');
  });

  it('every mapped method is a known method; unknown names are rejected', () => {
    for (const m of Object.keys(FAJR_METHODS)) expect(isFajrMethod(m)).toBe(true);
    for (const m of ['mwl', 'Other', 'toString', '', null, 18]) expect(isFajrMethod(m)).toBe(false);
  });
});

describe('fajrOffsetFor (D35 registration: "Is Fajr at HH:mm?")', () => {
  const algiers = CITIES[0]!;
  const date = '2026-11-29';

  it('returns the correction as an offset in −30…+60', () => {
    const computed = fajrTimeOn(date, auto(algiers));
    expect(fajrOffsetFor(date, auto(algiers), computed)).toBe(0);
    const plus = (n: number) => {
      const t = toMin(computed) + n;
      return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    };
    expect(fajrOffsetFor(date, auto(algiers), plus(15))).toBe(15);
    expect(fajrOffsetFor(date, auto(algiers), plus(60))).toBe(60);
    expect(fajrOffsetFor(date, auto(algiers), plus(-30))).toBe(-30);
    expect(fajrOffsetFor(date, auto(algiers), plus(61))).toBeNull();
    expect(fajrOffsetFor(date, auto(algiers), plus(-31))).toBeNull();
    // The imam's existing offset does not change the answer (it replaces it).
    expect(fajrOffsetFor(date, auto(algiers, { fajrOffsetMin: 20 }), plus(5))).toBe(5);
  });

  it('wraps around midnight', () => {
    const odd: FajrConfig = {
      timeZone: 'Etc/GMT+12',
      fajrTime: '05:00',
      fajrMode: 'auto',
      lat: 0,
      lng: 180,
      fajrMethod: 'MWL',
    };
    const computed = fajrTimeOn('2026-03-20', odd);
    const t = (toMin(computed) + 10) % 1440;
    const later = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    expect(fajrOffsetFor('2026-03-20', odd, later)).toBe(10);
  });

  it('returns null for an invalid time, invalid config or polar day', () => {
    expect(fajrOffsetFor(date, auto(algiers), '5:30')).toBeNull();
    expect(fajrOffsetFor(date, auto(algiers, { lat: undefined }), '05:30')).toBeNull();
    expect(fajrOffsetFor(date, auto(algiers, { fajrMethod: 'Nope' }), '05:30')).toBeNull();
    const tromso = auto(algiers, { lat: 69.6492, lng: 18.9553, timeZone: 'Europe/Oslo' });
    expect(fajrOffsetFor('2026-06-21', tromso, '02:00')).toBeNull();
  });
});
