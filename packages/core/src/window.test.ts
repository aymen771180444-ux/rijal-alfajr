import { describe, expect, it } from 'vitest';
import type { Mosque } from './types';
import { fajrMinutesOn, fajrTimeOn } from './fajr';
import {
  addDays,
  isInWindow,
  isValidTimeZone,
  localDateFor,
  nextWindowStart,
  parseFajrTime,
  windowStatus,
  type WindowConfig,
} from './window';

const at = (iso: string) => new Date(iso);
const m = (timeZone: string, fajrTime: string): WindowConfig => ({ timeZone, fajrTime });

describe('parseFajrTime / isValidTimeZone / addDays', () => {
  it('parses HH:mm strictly', () => {
    expect(parseFajrTime('00:00')).toBe(0);
    expect(parseFajrTime('05:30')).toBe(330);
    expect(parseFajrTime('23:59')).toBe(1439);
    for (const bad of ['5:30', '24:00', '12:60', '05:30:00', ' 05:30', '', null, 530]) {
      expect(parseFajrTime(bad)).toBeNull();
    }
  });
  it('validates IANA zones via Intl', () => {
    expect(isValidTimeZone('Africa/Algiers')).toBe(true);
    expect(isValidTimeZone('America/New_York')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
    expect(isValidTimeZone(undefined)).toBe(false);
  });
  it('adds calendar days across month, year and leap-day boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('isInWindow — fixed-offset zone (Africa/Algiers, UTC+1)', () => {
  const algiers = m('Africa/Algiers', '05:30'); // window 04:30–06:30 local = 03:30Z–05:30Z

  it('is inclusive at both ends', () => {
    expect(isInWindow(at('2026-11-29T03:29:59Z'), algiers)).toBe(false);
    expect(isInWindow(at('2026-11-29T03:30:00Z'), algiers)).toBe(true);
    expect(isInWindow(at('2026-11-29T04:30:00Z'), algiers)).toBe(true);
    expect(isInWindow(at('2026-11-29T05:30:00Z'), algiers)).toBe(true);
    expect(isInWindow(at('2026-11-29T05:30:01Z'), algiers)).toBe(false);
  });

  it('reports the phase and the local date', () => {
    expect(windowStatus(at('2026-11-29T02:00:00Z'), algiers)).toEqual({
      date: '2026-11-29',
      phase: 'before',
    });
    expect(windowStatus(at('2026-11-29T04:00:00Z'), algiers)).toEqual({
      date: '2026-11-29',
      phase: 'open',
    });
    expect(windowStatus(at('2026-11-29T12:00:00Z'), algiers)).toEqual({
      date: '2026-11-29',
      phase: 'closed',
    });
    // 23:30Z is already 00:30 local next day.
    expect(localDateFor(at('2026-11-29T23:30:00Z'), algiers)).toBe('2026-11-30');
  });

  it('accepts a full Mosque object', () => {
    const mosque: Mosque = {
      id: 'm1',
      name: 'Masjid',
      city: 'Algiers',
      country: 'DZ',
      region: 'Alger',
      type: 'masjid',
      lat: 36.75,
      lng: 3.06,
      timeZone: 'Africa/Algiers',
      fajrTime: '05:30',
      status: 'approved',
    };
    expect(isInWindow(at('2026-11-29T04:00:00Z'), mosque)).toBe(true);
  });
});

describe('local date differs from UTC date', () => {
  it('Asia/Kolkata (UTC+5:30): early Fajr is on the next UTC day', () => {
    const kolkata = m('Asia/Kolkata', '05:00'); // window 04:00–06:00 IST = 22:30Z–00:30Z
    expect(windowStatus(at('2026-01-01T23:00:00Z'), kolkata)).toEqual({
      date: '2026-01-02',
      phase: 'open',
    });
    expect(isInWindow(at('2026-01-01T22:29:00Z'), kolkata)).toBe(false);
    expect(isInWindow(at('2026-01-01T22:30:00Z'), kolkata)).toBe(true);
  });
  it('America/Los_Angeles: Fajr in the evening UTC', () => {
    const la = m('America/Los_Angeles', '05:45'); // PST: window 04:45–06:45 = 12:45Z–14:45Z
    expect(windowStatus(at('2026-12-01T13:00:00Z'), la)).toEqual({
      date: '2026-12-01',
      phase: 'open',
    });
    expect(localDateFor(at('2026-12-02T07:00:00Z'), la)).toBe('2026-12-01'); // 23:00 local
  });
});

describe('DST — Europe/Paris', () => {
  const paris = m('Europe/Paris', '05:45');

  it('spring forward day (2026-03-29, CET→CEST): window follows local clock', () => {
    // Day before, CET (UTC+1): 04:45–06:45 local = 03:45Z–05:45Z
    expect(isInWindow(at('2026-03-28T03:45:00Z'), paris)).toBe(true);
    expect(isInWindow(at('2026-03-28T05:45:00Z'), paris)).toBe(true);
    expect(isInWindow(at('2026-03-28T05:46:00Z'), paris)).toBe(false);
    // DST day, CEST (UTC+2): 02:45Z–04:45Z
    expect(isInWindow(at('2026-03-29T02:44:00Z'), paris)).toBe(false);
    expect(isInWindow(at('2026-03-29T02:45:00Z'), paris)).toBe(true);
    expect(isInWindow(at('2026-03-29T04:45:00Z'), paris)).toBe(true);
    expect(isInWindow(at('2026-03-29T04:46:00Z'), paris)).toBe(false);
    expect(localDateFor(at('2026-03-29T03:00:00Z'), paris)).toBe('2026-03-29');
    // Midnight boundary on the DST day: 22:30Z on the 28th = 23:30 CET, still the 28th.
    expect(localDateFor(at('2026-03-28T22:30:00Z'), paris)).toBe('2026-03-28');
    expect(localDateFor(at('2026-03-28T23:30:00Z'), paris)).toBe('2026-03-29');
  });

  it('nextWindowStart across spring forward is 23 h after the previous opening', () => {
    expect(nextWindowStart(at('2026-03-28T06:00:00Z'), paris).toISOString()).toBe(
      '2026-03-29T02:45:00.000Z',
    );
  });

  it('fall back day (2026-10-25, CEST→CET)', () => {
    const p = m('Europe/Paris', '06:30');
    // CET (UTC+1): 05:30–07:30 local = 04:30Z–06:30Z
    expect(isInWindow(at('2026-10-25T04:29:00Z'), p)).toBe(false);
    expect(isInWindow(at('2026-10-25T04:30:00Z'), p)).toBe(true);
    expect(isInWindow(at('2026-10-25T06:30:00Z'), p)).toBe(true);
    expect(isInWindow(at('2026-10-25T06:31:00Z'), p)).toBe(false);
    // Day before, CEST: 03:30Z
    expect(nextWindowStart(at('2026-10-23T12:00:00Z'), p).toISOString()).toBe(
      '2026-10-24T03:30:00.000Z',
    );
    expect(nextWindowStart(at('2026-10-24T12:00:00Z'), p).toISOString()).toBe(
      '2026-10-25T04:30:00.000Z',
    );
  });
});

describe('DST — America/New_York', () => {
  const ny = m('America/New_York', '06:00');

  it('spring forward day (2026-03-08, EST→EDT)', () => {
    // Day before, EST (UTC-5): 05:00–07:00 local = 10:00Z–12:00Z
    expect(isInWindow(at('2026-03-07T10:00:00Z'), ny)).toBe(true);
    expect(isInWindow(at('2026-03-07T09:59:00Z'), ny)).toBe(false);
    // DST day, EDT (UTC-4): 09:00Z–11:00Z
    expect(isInWindow(at('2026-03-08T08:59:00Z'), ny)).toBe(false);
    expect(isInWindow(at('2026-03-08T09:00:00Z'), ny)).toBe(true);
    expect(isInWindow(at('2026-03-08T11:00:00Z'), ny)).toBe(true);
    expect(isInWindow(at('2026-03-08T11:01:00Z'), ny)).toBe(false);
    expect(localDateFor(at('2026-03-08T04:30:00Z'), ny)).toBe('2026-03-07'); // 23:30 EST
    expect(localDateFor(at('2026-03-08T05:30:00Z'), ny)).toBe('2026-03-08'); // 00:30 EST
    expect(nextWindowStart(at('2026-03-07T12:30:00Z'), ny).toISOString()).toBe(
      '2026-03-08T09:00:00.000Z',
    );
  });

  it('fall back day (2026-11-01, EDT→EST)', () => {
    // EST (UTC-5): 05:00–07:00 local = 10:00Z–12:00Z
    expect(isInWindow(at('2026-11-01T09:59:00Z'), ny)).toBe(false);
    expect(isInWindow(at('2026-11-01T10:00:00Z'), ny)).toBe(true);
    expect(isInWindow(at('2026-11-01T12:00:00Z'), ny)).toBe(true);
    expect(nextWindowStart(at('2026-10-31T12:30:00Z'), ny).toISOString()).toBe(
      '2026-11-01T10:00:00.000Z',
    );
  });

  it('window start inside the spring-forward gap opens when the clock jumps', () => {
    const early = m('America/New_York', '03:30'); // start 02:30 does not exist on 2026-03-08
    const start = nextWindowStart(at('2026-03-08T04:00:00Z'), early); // 23:00 EST on the 7th
    expect(start.toISOString()).toBe('2026-03-08T07:00:00.000Z'); // 02:00 EST -> 03:00 EDT
    expect(isInWindow(start, early)).toBe(true);
    expect(isInWindow(new Date(start.getTime() - 1000), early)).toBe(false);
  });

  it('window start inside the fall-back overlap uses the first occurrence', () => {
    const early = m('America/New_York', '02:30'); // start 01:30 happens twice on 2026-11-01
    const start = nextWindowStart(at('2026-11-01T00:00:00Z'), early);
    expect(start.toISOString()).toBe('2026-11-01T05:30:00.000Z'); // 01:30 EDT
    expect(isInWindow(start, early)).toBe(true);
  });
});

describe('mosque near midnight', () => {
  it('Fajr 00:30: window starts the evening before; one Fajr = one date', () => {
    const mq = m('Africa/Algiers', '00:30'); // window 23:30 (previous day) – 01:30
    const first = at('2026-06-20T22:45:00Z'); // 23:45 local on the 20th
    const second = at('2026-06-20T23:15:00Z'); // 00:15 local on the 21st
    expect(windowStatus(first, mq)).toEqual({ date: '2026-06-21', phase: 'open' });
    expect(windowStatus(second, mq)).toEqual({ date: '2026-06-21', phase: 'open' });
    expect(localDateFor(first, mq)).toBe(localDateFor(second, mq)); // double scan → same date
    expect(windowStatus(at('2026-06-20T22:00:00Z'), mq)).toEqual({
      date: '2026-06-20',
      phase: 'closed',
    }); // 23:00 local
    expect(windowStatus(at('2026-06-21T01:00:00Z'), mq)).toEqual({
      date: '2026-06-21',
      phase: 'closed',
    }); // 02:00 local
    expect(nextWindowStart(at('2026-06-20T22:00:00Z'), mq).toISOString()).toBe(
      '2026-06-20T22:30:00.000Z',
    );
    expect(nextWindowStart(second, mq).toISOString()).toBe('2026-06-21T22:30:00.000Z');
  });

  it('Fajr 23:30: window ends after midnight and stays on the Fajr date', () => {
    const mq = m('Africa/Algiers', '23:30'); // window 22:30 – 00:30 (next day)
    expect(windowStatus(at('2026-06-20T23:15:00Z'), mq)).toEqual({
      date: '2026-06-20',
      phase: 'open',
    }); // 00:15 local on the 21st
    expect(windowStatus(at('2026-06-20T23:45:00Z'), mq)).toEqual({
      date: '2026-06-21',
      phase: 'before',
    }); // 00:45 local on the 21st
    expect(nextWindowStart(at('2026-06-20T23:45:00Z'), mq).toISOString()).toBe(
      '2026-06-21T21:30:00.000Z',
    );
  });

  it('Fajr 00:00 and 23:59 edge values', () => {
    const zero = m('UTC', '00:00'); // window 23:00 – 01:00
    expect(windowStatus(at('2026-06-20T23:00:00Z'), zero)).toEqual({
      date: '2026-06-21',
      phase: 'open',
    });
    expect(windowStatus(at('2026-06-21T01:00:00Z'), zero)).toEqual({
      date: '2026-06-21',
      phase: 'open',
    });
    const late = m('UTC', '23:59'); // window 22:59 – 00:59
    expect(windowStatus(at('2026-06-21T00:59:00Z'), late)).toEqual({
      date: '2026-06-20',
      phase: 'open',
    });
    expect(windowStatus(at('2026-06-21T01:00:00Z'), late)).toEqual({
      date: '2026-06-21',
      phase: 'before',
    });
  });

  it('high latitude with DST (Europe/Oslo, Fajr 00:45 in summer)', () => {
    const oslo = m('Europe/Oslo', '00:45'); // CEST: window 23:45 – 01:45 local = 21:45Z – 23:45Z
    expect(windowStatus(at('2026-06-20T21:50:00Z'), oslo)).toEqual({
      date: '2026-06-21',
      phase: 'open',
    });
    expect(nextWindowStart(at('2026-06-20T12:00:00Z'), oslo).toISOString()).toBe(
      '2026-06-20T21:45:00.000Z',
    );
  });
});

describe('nextWindowStart', () => {
  const algiers = m('Africa/Algiers', '05:30');
  it('before the window: today; during or after: tomorrow', () => {
    expect(nextWindowStart(at('2026-11-29T01:00:00Z'), algiers).toISOString()).toBe(
      '2026-11-29T03:30:00.000Z',
    );
    expect(nextWindowStart(at('2026-11-29T03:30:00Z'), algiers).toISOString()).toBe(
      '2026-11-30T03:30:00.000Z',
    );
    expect(nextWindowStart(at('2026-11-29T04:00:00Z'), algiers).toISOString()).toBe(
      '2026-11-30T03:30:00.000Z',
    );
    expect(nextWindowStart(at('2026-12-31T20:00:00Z'), algiers).toISOString()).toBe(
      '2027-01-01T03:30:00.000Z',
    );
  });
});

describe('invalid mosque data throws RangeError', () => {
  it('rejects bad Date, fajrTime and timeZone', () => {
    const good = m('Africa/Algiers', '05:30');
    expect(() => isInWindow(new Date(NaN), good)).toThrow(RangeError);
    expect(() => isInWindow('2026-11-29' as unknown as Date, good)).toThrow(RangeError);
    expect(() => localDateFor(at('2026-11-29T04:00:00Z'), m('Africa/Algiers', '5:30'))).toThrow(
      RangeError,
    );
    expect(() => nextWindowStart(at('2026-11-29T04:00:00Z'), m('Nowhere/Land', '05:30'))).toThrow(
      RangeError,
    );
  });
});

// ---------------------------------------------------------------------------------------------------
// Daily Fajr (D35, C-08): every function uses the Fajr of the date it evaluates.
// ---------------------------------------------------------------------------------------------------

const MIN = 60_000;
/** UTC instant of local wall time `minutes` after midnight of `date` in a zone with a fixed `offsetMin`. */
const localAt = (date: string, minutes: number, offsetMin: number): Date => {
  const [y, mo, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, mo - 1, d) + (minutes - offsetMin) * MIN);
};

const algiersAuto: WindowConfig = {
  timeZone: 'Africa/Algiers', // UTC+1 all year
  fajrTime: '05:30',
  fajrMode: 'auto',
  lat: 36.7538,
  lng: 3.0588,
  fajrMethod: 'Algeria',
  fajrOffsetMin: 0,
};

describe('daily Fajr — auto mode', () => {
  it('the window follows the computed Fajr of each date (summer vs winter)', () => {
    for (const date of ['2026-06-21', '2026-12-21']) {
      const f = fajrMinutesOn(date, algiersAuto);
      expect(f).not.toBe(330); // never the stored '05:30'
      const start = localAt(date, f - 60, 60);
      const end = localAt(date, f + 60, 60);
      expect(isInWindow(new Date(start.getTime() - 1000), algiersAuto)).toBe(false);
      expect(isInWindow(start, algiersAuto)).toBe(true);
      expect(isInWindow(end, algiersAuto)).toBe(true);
      expect(isInWindow(new Date(end.getTime() + 1000), algiersAuto)).toBe(false);
      expect(windowStatus(localAt(date, f, 60), algiersAuto)).toEqual({ date, phase: 'open' });
      expect(windowStatus(localAt(date, f - 61, 60), algiersAuto).phase).toBe('before');
      expect(windowStatus(localAt(date, f + 61, 60), algiersAuto).phase).toBe('closed');
    }
    // About three hours between the June and December Fajr in Algiers.
    expect(
      fajrMinutesOn('2026-12-21', algiersAuto) - fajrMinutesOn('2026-06-21', algiersAuto),
    ).toBeGreaterThan(150);
  });

  it('the offset moves the window', () => {
    const date = '2026-11-29';
    const f = fajrMinutesOn(date, algiersAuto);
    const later = { ...algiersAuto, fajrOffsetMin: 20 };
    expect(isInWindow(localAt(date, f - 60, 60), later)).toBe(false);
    expect(isInWindow(localAt(date, f - 40, 60), later)).toBe(true);
    expect(isInWindow(localAt(date, f + 80, 60), later)).toBe(true);
  });

  it("nextWindowStart uses the next date's own Fajr", () => {
    const f29 = fajrMinutesOn('2026-11-29', algiersAuto);
    const f30 = fajrMinutesOn('2026-11-30', algiersAuto);
    expect(f30).not.toBe(f29); // Fajr moves ~1 min a day in November
    expect(nextWindowStart(localAt('2026-11-29', 0, 60), algiersAuto).toISOString()).toBe(
      localAt('2026-11-29', f29 - 60, 60).toISOString(),
    );
    expect(nextWindowStart(localAt('2026-11-29', f29, 60), algiersAuto).toISOString()).toBe(
      localAt('2026-11-30', f30 - 60, 60).toISOString(),
    );
    expect(fajrTimeOn('2026-11-29', algiersAuto)).toMatch(/^0[5-6]:[0-5][0-9]$/);
  });

  it('DST: Europe/Paris auto around spring forward and fall back', () => {
    const paris: WindowConfig = {
      timeZone: 'Europe/Paris',
      fajrTime: '06:00',
      fajrMode: 'auto',
      lat: 48.8566,
      lng: 2.3522,
      fajrMethod: 'France',
    };
    const cases: [string, number][] = [
      ['2026-03-28', 60], // CET
      ['2026-03-29', 120], // CEST (DST day)
      ['2026-10-24', 120], // CEST
      ['2026-10-25', 60], // CET (DST day)
    ];
    for (const [date, offset] of cases) {
      const f = fajrMinutesOn(date, paris);
      const start = localAt(date, f - 60, offset);
      expect(isInWindow(start, paris), date).toBe(true);
      expect(isInWindow(new Date(start.getTime() - 1000), paris), date).toBe(false);
      expect(localDateFor(start, paris)).toBe(date);
    }
    // The opening after the 28th's window is the 29th's, on the new CEST clock.
    const f28 = fajrMinutesOn('2026-03-28', paris);
    const f29 = fajrMinutesOn('2026-03-29', paris);
    expect(nextWindowStart(localAt('2026-03-28', f28 + 90, 60), paris).toISOString()).toBe(
      localAt('2026-03-29', f29 - 60, 120).toISOString(),
    );
  });

  it('D29 near midnight: Fajr ~00:30 (window starts the evening before) gives one date', () => {
    // Algiers zone, coordinates shifted ~47° east so the computed Fajr lands just after midnight.
    const east: WindowConfig = { ...algiersAuto, lng: 49.8, fajrMethod: 'MWL' };
    const f21 = fajrMinutesOn('2026-06-21', east);
    expect(f21).toBeGreaterThanOrEqual(0);
    expect(f21).toBeLessThan(60);
    const evening = localAt('2026-06-21', f21 - 50, 60); // 23:xx local on the 20th
    const night = localAt('2026-06-21', f21 + 10, 60); // just after midnight on the 21st
    expect(windowStatus(evening, east)).toEqual({ date: '2026-06-21', phase: 'open' });
    expect(windowStatus(night, east)).toEqual({ date: '2026-06-21', phase: 'open' });
    expect(windowStatus(localAt('2026-06-21', f21 - 70, 60), east)).toEqual({
      date: '2026-06-20',
      phase: 'closed',
    });
    const f22 = fajrMinutesOn('2026-06-22', east);
    expect(nextWindowStart(night, east).toISOString()).toBe(
      localAt('2026-06-22', f22 - 60, 60).toISOString(),
    );
  });

  it('D29 near midnight: Fajr ~23:30 (window ends after midnight) stays on the Fajr date', () => {
    // Synthetic: UTC+14 zone with a far-west longitude puts the computed Fajr at ~23:30 local.
    const west: WindowConfig = {
      ...algiersAuto,
      timeZone: 'Pacific/Kiritimati',
      lng: -100,
      fajrMethod: 'MWL',
    };
    const f = fajrMinutesOn('2026-06-21', west);
    expect(f).toBeGreaterThan(1380);
    expect(f).toBeLessThan(1439);
    const afterMidnight = localAt('2026-06-21', f + 50, 840); // 00:xx on the 22nd
    expect(windowStatus(afterMidnight, west)).toEqual({ date: '2026-06-21', phase: 'open' });
    expect(localDateFor(afterMidnight, west)).toBe(
      localDateFor(localAt('2026-06-21', f - 50, 840), west),
    );
  });

  it('polar day: the stored fajrTime is used', () => {
    const tromso: WindowConfig = {
      timeZone: 'Europe/Oslo',
      fajrTime: '02:00',
      fajrMode: 'auto',
      lat: 69.6492,
      lng: 18.9553,
      fajrMethod: 'MWL',
    };
    expect(isInWindow(at('2026-06-21T00:00:00Z'), tromso)).toBe(true); // 02:00 CEST
    expect(isInWindow(at('2026-06-20T22:59:00Z'), tromso)).toBe(false); // 00:59 CEST
  });

  it('invalid daily-Fajr data throws RangeError', () => {
    const now = at('2026-11-29T04:00:00Z');
    expect(() => isInWindow(now, { ...algiersAuto, lat: 120 })).toThrow(RangeError);
    expect(() => localDateFor(now, { ...algiersAuto, fajrMethod: 'Unknown' })).toThrow(RangeError);
    expect(() => nextWindowStart(now, { ...algiersAuto, fajrOffsetMin: 90 })).toThrow(RangeError);
    expect(() => windowStatus(now, { ...algiersAuto, timeZone: 'Nowhere/Land' })).toThrow(
      RangeError,
    );
  });
});

describe('daily Fajr — backward compatibility', () => {
  it('{ timeZone, fajrTime } and an explicit fixed config behave exactly the same', () => {
    const zones: [string, string][] = [
      ['Africa/Algiers', '05:30'],
      ['Europe/Paris', '05:45'],
      ['America/New_York', '03:30'],
      ['Africa/Algiers', '00:30'],
      ['Africa/Algiers', '23:30'],
    ];
    for (const [timeZone, fajrTime] of zones) {
      const plain = m(timeZone, fajrTime);
      const fixed: WindowConfig = {
        ...algiersAuto,
        timeZone,
        fajrTime,
        fajrMode: 'fixed',
        fajrOffsetMin: 45,
      };
      // Every 17 minutes over the 2026 spring-forward week and an ordinary week.
      for (const startIso of ['2026-03-05T00:00:00Z', '2026-06-18T00:00:00Z']) {
        const t0 = Date.parse(startIso);
        for (let t = t0; t < t0 + 7 * 86_400_000; t += 17 * MIN) {
          const now = new Date(t);
          expect(windowStatus(now, fixed)).toEqual(windowStatus(now, plain));
          expect(nextWindowStart(now, fixed).getTime()).toBe(nextWindowStart(now, plain).getTime());
        }
      }
    }
  });

  it('a Mosque without the new fields is fixed', () => {
    const mosque: Mosque = {
      id: 'm1',
      name: 'Masjid',
      city: 'Algiers',
      country: 'DZ',
      region: 'Alger',
      type: 'masjid',
      lat: 36.75,
      lng: 3.06,
      timeZone: 'Africa/Algiers',
      fajrTime: '05:30',
      status: 'approved',
    };
    // 06:00 local: inside the fixed 04:30-06:30 window, outside the computed (~03:37 MWL) one.
    expect(isInWindow(at('2026-06-21T05:00:00Z'), mosque)).toBe(true);
    expect(isInWindow(at('2026-06-21T05:00:00Z'), { ...mosque, fajrMode: 'auto' })).toBe(false);
  });
});
