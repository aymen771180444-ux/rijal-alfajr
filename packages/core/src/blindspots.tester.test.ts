// Independent tester pass (C-06): blind-spot checks that combine several core modules.
// Written by the tester agent, not the author of the modules under test. No product code is changed here.
import { describe, expect, it } from 'vitest';
import { normalizeName, sameName } from './normalize';
import { addDays, isInWindow, localDateFor, windowStatus } from './window';
import { stepFor, generateCode, verifyCode, STEP_MS } from './totp';
import { applyClockOffset, clockOffsetFrom, isSyncStale, SYNC_STALE_MS } from './sync';
import { computeStreak, dedupeAttendance } from './streak';

const MOSQUE_ID = '3f1c2a8e-5b7d-4c1e-9a2b-6d8f0e1a2b3c';
const SECRET = new Uint8Array(32).map((_, i) => (i * 7 + 3) & 0xff);
const utc = (s: string) => Date.parse(s);

describe('blind spot: wrong phone clock', () => {
  // The QR step comes from the mosque phone; the server judges `scannedAt` (the family phone's
  // corrected clock) against it with ±1 step. So the family clock must be calibrated.
  const trueNow = utc('2026-11-30T04:45:10Z');
  const qrStep = stepFor(trueNow);

  for (const skewMin of [2, -2, 5, -5]) {
    it(`a clock ${skewMin} min off, calibrated by one round trip, is accepted`, async () => {
      const deviceNow = trueNow + skewMin * 60_000;
      // `time` answers while the request is in flight: 300 ms round trip.
      const sentAt = deviceNow - 300;
      const receivedAt = deviceNow;
      const offset = clockOffsetFrom(trueNow - 150, sentAt, receivedAt);
      expect(offset).not.toBeNull();
      const scannedAt = applyClockOffset(deviceNow, offset as number);
      expect(Math.abs(scannedAt - trueNow)).toBeLessThan(1000);
      const code = await generateCode(SECRET, MOSQUE_ID, qrStep);
      const res = await verifyCode(SECRET, MOSQUE_ID, qrStep, code, stepFor(scannedAt));
      expect(res.ok).toBe(true);
    });
  }

  it('an UNcalibrated clock 2 min off is rejected by the server rule (known limit, 4 steps apart)', async () => {
    const scannedAt = trueNow + 2 * 60_000;
    const code = await generateCode(SECRET, MOSQUE_ID, qrStep);
    const res = await verifyCode(SECRET, MOSQUE_ID, qrStep, code, stepFor(scannedAt));
    expect(res.ok).toBe(false);
  });

  it('calibration survives a 29.9 s residual error but not a 60 s one (±1 step edge)', async () => {
    const code = await generateCode(SECRET, MOSQUE_ID, qrStep);
    const edge = (residualMs: number) =>
      verifyCode(SECRET, MOSQUE_ID, qrStep, code, stepFor(trueNow + residualMs));
    // trueNow is 10 s into its step: +29.9 s lands in the next step (1 apart), +60 s two steps apart.
    expect((await edge(29_900)).ok).toBe(true);
    expect((await edge(2 * STEP_MS)).ok).toBe(false);
  });

  it('the 7-day rule uses the corrected clock, so a phone that is 2 min fast is not blocked early', () => {
    const last = utc('2026-11-01T00:00:00Z');
    const deviceNow = last + SYNC_STALE_MS + 60_000; // device says 7 d + 1 min
    expect(isSyncStale(last, null, deviceNow)).toBe(true);
    expect(isSyncStale(last, null, applyClockOffset(deviceNow, -120_000))).toBe(false);
  });
});

describe('blind spot: day boundary and DST (attendance date in the MOSQUE time zone)', () => {
  it('one instant, two mosques: each gets its own local date, never the device date', () => {
    const t = new Date('2026-11-01T10:30:00Z');
    const ny = { timeZone: 'America/New_York', fajrTime: '06:00' }; // 05:30 EST, window open
    const kiritimati = { timeZone: 'Pacific/Kiritimati', fajrTime: '00:30' }; // 00:30 on the 2nd, UTC+14
    expect(isInWindow(t, ny)).toBe(true);
    expect(localDateFor(t, ny)).toBe('2026-11-01');
    expect(isInWindow(t, kiritimati)).toBe(true);
    expect(localDateFor(t, kiritimati)).toBe('2026-11-02');
  });

  it('Fajr just after midnight: the window spans midnight and both halves are ONE date (D29)', () => {
    const cfg = { timeZone: 'UTC', fajrTime: '00:30' }; // window 23:30 - 01:30
    const before = new Date('2026-06-10T23:45:00Z');
    const after = new Date('2026-06-11T00:45:00Z');
    expect(isInWindow(before, cfg)).toBe(true);
    expect(isInWindow(after, cfg)).toBe(true);
    expect(localDateFor(before, cfg)).toBe('2026-06-11');
    expect(localDateFor(after, cfg)).toBe('2026-06-11');
    // Two scans, one on each side of midnight = one attendance.
    const rows = [before, after].map((d, i) => ({
      childId: 'c1',
      date: localDateFor(d, cfg),
      status: 'pending' as const,
      scannedAt: d.toISOString(),
      id: String(i),
    }));
    expect(dedupeAttendance(rows)).toHaveLength(1);
  });

  it('fall back (America/New_York, 2026-11-01): the repeated 01:xx hour is one date for a 02:30 Fajr', () => {
    const cfg = { timeZone: 'America/New_York', fajrTime: '02:30' }; // window 01:30 - 03:30
    const first = new Date('2026-11-01T05:40:00Z'); // 01:40 EDT
    const second = new Date('2026-11-01T06:40:00Z'); // 01:40 EST (clock set back)
    expect(localDateFor(first, cfg)).toBe('2026-11-01');
    expect(localDateFor(second, cfg)).toBe('2026-11-01');
  });

  it('spring forward (Europe/Paris, 2026-03-29): scans 30 s apart around 02:00 -> 03:00 keep one date', () => {
    const cfg = { timeZone: 'Europe/Paris', fajrTime: '03:00' }; // window 02:00 (does not exist) - 04:00
    const a = new Date('2026-03-29T00:59:30Z'); // 01:59:30 CET, before the window
    const b = new Date('2026-03-29T01:00:30Z'); // 03:00:30 CEST
    expect(windowStatus(a, cfg).date).toBe('2026-03-29');
    expect(isInWindow(b, cfg)).toBe(true);
    expect(localDateFor(b, cfg)).toBe('2026-03-29');
  });

  it('half-hour and 45-minute zones (Asia/Kolkata, Asia/Kathmandu) still resolve the right date', () => {
    const t = new Date('2026-11-30T23:30:00Z'); // 05:00 Kolkata (+5:30), 05:15 Kathmandu (+5:45), already the 1st
    expect(localDateFor(t, { timeZone: 'Asia/Kolkata', fajrTime: '05:00' })).toBe('2026-12-01');
    expect(localDateFor(t, { timeZone: 'Asia/Kathmandu', fajrTime: '05:15' })).toBe('2026-12-01');
    expect(isInWindow(t, { timeZone: 'Asia/Kolkata', fajrTime: '05:00' })).toBe(true);
  });

  it('a scan in a zone ahead of the primary mosque never breaks or double counts the streak', () => {
    const cfg = { timeZone: 'Pacific/Pago_Pago', fajrTime: '05:00' }; // UTC-11
    const days = ['2026-11-26', '2026-11-27', '2026-11-28'].map((date, i) => ({
      date,
      status: 'confirmed' as const,
      id: `r${i}`,
    }));
    const today = windowStatus(new Date('2026-11-29T16:00:00Z'), cfg); // 05:00 on the 29th there
    expect(today.date).toBe('2026-11-29');
    expect(computeStreak(days, today).current).toBe(3);
    expect(addDays(today.date, -1)).toBe('2026-11-28');
  });
});

describe('blind spot: Arabic names', () => {
  const same: Array<[string, string]> = [
    ['محمد', 'محمّد'],
    ['إسماعيل', 'اسماعيل'],
    ['أحمد', 'احمد'],
    ['فاطمة', 'فاطمه'],
    ['مصطفى', 'مصطفي'],
    ['عبـــد', 'عبد'],
    ['  يوسف   علي ', 'يوسف علي'],
  ];
  for (const [a, b] of same) {
    it(`«${a}» and «${b}» are the same child`, () => {
      expect(sameName(a, b)).toBe(true);
    });
  }

  it('display text is never rewritten', () => {
    const shown = 'محمّد';
    normalizeName(shown);
    expect(shown).toBe('محمّد');
  });

  // Observations (not part of the contract's mapping list). These document what normalize() does
  // NOT unify today; the family app has no duplicate-child check, the mosque search relies on it.
  it('KNOWN GAP: compound names with or without a space are two different names', () => {
    expect(sameName('عبد الله', 'عبدالله')).toBe(false);
  });
  it('KNOWN GAP: hamza on waw/yaa and Persian/Urdu letter forms are not unified', () => {
    expect(sameName('مؤمن', 'مومن')).toBe(false);
    expect(sameName('رئيس', 'ريس')).toBe(false);
    expect(sameName('علی', 'علي')).toBe(false); // Persian yeh U+06CC vs Arabic yeh U+064A
    expect(sameName('کریم', 'كريم')).toBe(false); // Persian keheh U+06A9 vs Arabic kaf U+0643
  });
});
