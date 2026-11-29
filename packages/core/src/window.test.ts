import { describe, expect, it } from 'vitest';
import type { Mosque } from './types';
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
