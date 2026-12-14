import { describe, expect, it } from 'vitest';
import { encodeCardQR, encodeDemoQR, encodeMosqueQR, isDemoQR, parseQR } from './qr';
import { generateCode, stepFor, verifyCode } from './totp';

const MOSQUE = '3f1c2a8e-5b7d-4c1e-9a2b-6d8f0e1a2b3c';
const CHILD = '9b2e4f60-1a3c-4d5e-8f70-112233445566';
const CODE = 'ANT2JPCFICLE2';

describe('encodeMosqueQR / encodeCardQR', () => {
  it('builds the contract payloads', () => {
    expect(encodeMosqueQR(MOSQUE, 59_333_333, CODE)).toBe(`RAF1|${MOSQUE}|59333333|${CODE}`);
    expect(encodeCardQR(CHILD)).toBe(`RAFC1|${CHILD}`);
  });
  it('throws on invalid values (programmer errors)', () => {
    expect(() => encodeMosqueQR('', 1, CODE)).toThrow(RangeError);
    expect(() => encodeMosqueQR('a|b', 1, CODE)).toThrow(RangeError);
    expect(() => encodeMosqueQR(MOSQUE, -1, CODE)).toThrow(RangeError);
    expect(() => encodeMosqueQR(MOSQUE, 1.5, CODE)).toThrow(RangeError);
    expect(() => encodeMosqueQR(MOSQUE, 1, 'short')).toThrow(RangeError);
    expect(() => encodeCardQR('x y')).toThrow(RangeError);
  });
});

describe('parseQR', () => {
  it('round-trips a mosque payload', () => {
    expect(parseQR(encodeMosqueQR(MOSQUE, 59_333_333, CODE))).toEqual({
      ok: true,
      payload: { kind: 'mosque', mosqueId: MOSQUE, step: 59_333_333, code: CODE },
    });
    expect(parseQR(`RAF1|m|0|${CODE}`)).toEqual({
      ok: true,
      payload: { kind: 'mosque', mosqueId: 'm', step: 0, code: CODE },
    });
  });

  it('round-trips a card payload', () => {
    expect(parseQR(encodeCardQR(CHILD))).toEqual({
      ok: true,
      payload: { kind: 'card', childId: CHILD },
    });
  });

  it('trims surrounding whitespace added by scanners', () => {
    expect(parseQR(`  RAFC1|${CHILD}\n`)).toEqual({
      ok: true,
      payload: { kind: 'card', childId: CHILD },
    });
  });

  it('returns typed errors and never throws', () => {
    const cases: Array<[unknown, string]> = [
      [undefined, 'not_a_string'],
      [null, 'not_a_string'],
      [42, 'not_a_string'],
      [{}, 'not_a_string'],
      ['', 'empty'],
      ['   ', 'empty'],
      ['https://example.com', 'unknown_prefix'],
      ['raf1|m|1|' + CODE, 'unknown_prefix'],
      ['RAF2|m|1|' + CODE, 'unknown_prefix'],
      ['RAF1|m|1', 'wrong_field_count'],
      [`RAF1|m|1|${CODE}|extra`, 'wrong_field_count'],
      [`RAF1||1|${CODE}`, 'bad_id'],
      [`RAF1|m m|1|${CODE}`, 'bad_id'],
      [`RAF1|${'a'.repeat(65)}|1|${CODE}`, 'bad_id'],
      [`RAF1|m||${CODE}`, 'bad_step'],
      [`RAF1|m|-1|${CODE}`, 'bad_step'],
      [`RAF1|m|+1|${CODE}`, 'bad_step'],
      [`RAF1|m|01|${CODE}`, 'bad_step'],
      [`RAF1|m|1.5|${CODE}`, 'bad_step'],
      [`RAF1|m|1e5|${CODE}`, 'bad_step'],
      [`RAF1|m|9999999999999999|${CODE}`, 'bad_step'], // > Number.MAX_SAFE_INTEGER
      [`RAF1|m|12345678901234567|${CODE}`, 'bad_step'],
      ['RAF1|m|1|', 'bad_code'],
      [`RAF1|m|1|${CODE.toLowerCase()}`, 'bad_code'],
      ['RAF1|m|1|ANT2JPCFICLE1', 'bad_code'], // '1' is not base32
      [`RAF1|m|1|${CODE}A`, 'bad_code'],
      ['RAFC1', 'wrong_field_count'],
      [`RAFC1|${CHILD}|x`, 'wrong_field_count'],
      ['RAFC1|', 'bad_id'],
      ['RAFC1|<script>', 'bad_id'],
    ];
    for (const [input, error] of cases) {
      expect(parseQR(input), String(input)).toEqual({ ok: false, error });
    }
  });

  it('end-to-end: mosque shows QR, child scans, server verifies', async () => {
    const secret = crypto.getRandomValues(new Uint8Array(32));
    const now = Date.parse('2026-11-29T04:10:00Z');
    const step = stepFor(now);
    const qr = encodeMosqueQR(MOSQUE, step, await generateCode(secret, MOSQUE, step));
    const parsed = parseQR(qr);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.payload.kind !== 'mosque') throw new Error('unexpected');
    const p = parsed.payload;
    expect(await verifyCode(secret, p.mosqueId, p.step, p.code, stepFor(now + 20_000))).toEqual({
      ok: true,
    });
  });
});

describe('demo QR (C-15)', () => {
  it('round-trips and is never a mosque or card payload', () => {
    const text = encodeDemoQR(123);
    expect(isDemoQR(text)).toBe(true);
    expect(parseQR(text)).toEqual({ ok: false, error: 'unknown_prefix' });
  });
  it('rejects anything else', () => {
    expect(isDemoQR('RAFD1|x')).toBe(false);
    expect(isDemoQR('RAFD1|1|2')).toBe(false);
    expect(isDemoQR(encodeCardQR('abc'))).toBe(false);
    expect(isDemoQR(42)).toBe(false);
    expect(() => encodeDemoQR(-1)).toThrow(RangeError);
  });
});
