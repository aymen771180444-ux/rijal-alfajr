import { describe, expect, it } from 'vitest';
import { CODE_LENGTH, STEP_MS, base32Encode, generateCode, stepFor, verifyCode } from './totp';

const secret = new Uint8Array(32).map((_, i) => i);
const otherSecret = new Uint8Array(32).map((_, i) => 255 - i);
const MOSQUE = '3f1c2a8e-5b7d-4c1e-9a2b-6d8f0e1a2b3c';

// Reference vectors computed outside this code: Node `crypto.createHmac('sha256')` for the
// first 8 bytes, then Python `base64.b32encode` (padding stripped). Secret = bytes 0..31.
const VECTORS: Array<[string, number, string]> = [
  [MOSQUE, 0, 'USR7OX4RW744G'], // a4a3f75f91b7f9c3
  [MOSQUE, 1, 'GYJNUDXZQ562K'], // 3612da0ef9877da5
  [MOSQUE, 59_333_333, 'ANT2JPCFICLE2'], // 0367a4bc4540964d
  [MOSQUE, 2 ** 40, 'CLX6NQLVMON5U'], // 12efe6c175639bda
  ['m1', 1, 'SHV4P2HSR4C52'], // 91ebc7e8f28f05dd
];

describe('base32Encode', () => {
  it('matches RFC 4648 vectors (without padding)', () => {
    const enc = (s: string) => base32Encode(new TextEncoder().encode(s));
    expect(enc('')).toBe('');
    expect(enc('f')).toBe('MY');
    expect(enc('fo')).toBe('MZXQ');
    expect(enc('foo')).toBe('MZXW6');
    expect(enc('foob')).toBe('MZXW6YQ');
    expect(enc('fooba')).toBe('MZXW6YTB');
    expect(enc('foobar')).toBe('MZXW6YTBOI');
  });
  it('encodes 8 bytes as 13 characters', () => {
    expect(base32Encode(new Uint8Array(8).fill(255))).toBe('7777777777776');
    expect(base32Encode(new Uint8Array(8))).toBe('AAAAAAAAAAAAA');
  });
});

describe('stepFor', () => {
  it('is floor((now + offset) / 30000)', () => {
    expect(STEP_MS).toBe(30_000);
    expect(stepFor(0)).toBe(0);
    expect(stepFor(29_999)).toBe(0);
    expect(stepFor(30_000)).toBe(1);
    expect(stepFor(1_780_000_000_000)).toBe(Math.floor(1_780_000_000_000 / 30_000));
    expect(stepFor(60_000, -1)).toBe(1);
    expect(stepFor(60_000, 30_000)).toBe(3);
  });
  it('rejects non-finite time', () => {
    expect(() => stepFor(NaN)).toThrow(RangeError);
    expect(() => stepFor(Infinity)).toThrow(RangeError);
    expect(() => stepFor(0, NaN)).toThrow(RangeError);
  });
});

describe('generateCode', () => {
  it('matches independent HMAC-SHA256 + base32 reference vectors', async () => {
    for (const [mosqueId, step, expected] of VECTORS) {
      expect(await generateCode(secret, mosqueId, step)).toBe(expected);
    }
  });
  it('is 13 uppercase base32 characters', async () => {
    const code = await generateCode(secret, MOSQUE, 123);
    expect(code).toHaveLength(CODE_LENGTH);
    expect(code).toMatch(/^[A-Z2-7]{13}$/);
  });
  it('is deterministic and changes with step, mosque and secret', async () => {
    const a = await generateCode(secret, MOSQUE, 100);
    expect(await generateCode(secret, MOSQUE, 100)).toBe(a);
    expect(await generateCode(secret, MOSQUE, 101)).not.toBe(a);
    expect(await generateCode(secret, 'other-mosque', 100)).not.toBe(a);
    expect(await generateCode(otherSecret, MOSQUE, 100)).not.toBe(a);
  });
  it('does not mutate the secret', async () => {
    const copy = new Uint8Array(secret);
    await generateCode(secret, MOSQUE, 5);
    expect(secret).toEqual(copy);
  });
  it('throws on programmer errors', async () => {
    await expect(generateCode(new Uint8Array(31), MOSQUE, 1)).rejects.toThrow(RangeError);
    await expect(generateCode(new Uint8Array(33), MOSQUE, 1)).rejects.toThrow(RangeError);
    await expect(generateCode([] as unknown as Uint8Array, MOSQUE, 1)).rejects.toThrow(RangeError);
    await expect(generateCode(secret, '', 1)).rejects.toThrow(RangeError);
    await expect(generateCode(secret, MOSQUE, -1)).rejects.toThrow(RangeError);
    await expect(generateCode(secret, MOSQUE, 1.5)).rejects.toThrow(RangeError);
    await expect(generateCode(secret, MOSQUE, NaN)).rejects.toThrow(RangeError);
  });
});

describe('verifyCode', () => {
  const serverStep = 59_333_333;

  it('accepts the exact step', async () => {
    const code = await generateCode(secret, MOSQUE, serverStep);
    expect(await verifyCode(secret, MOSQUE, serverStep, code, serverStep)).toEqual({ ok: true });
  });

  it('accepts clock skew of ±1 step and rejects ±2 steps', async () => {
    for (const delta of [-1, 1]) {
      const step = serverStep + delta;
      const code = await generateCode(secret, MOSQUE, step);
      expect(await verifyCode(secret, MOSQUE, step, code, serverStep)).toEqual({ ok: true });
    }
    for (const delta of [-2, 2, 10]) {
      const step = serverStep + delta;
      const code = await generateCode(secret, MOSQUE, step);
      expect(await verifyCode(secret, MOSQUE, step, code, serverStep)).toEqual({
        ok: false,
        reason: 'step_out_of_range',
      });
    }
  });

  it('respects a custom tolerance', async () => {
    const code = await generateCode(secret, MOSQUE, serverStep + 1);
    expect(await verifyCode(secret, MOSQUE, serverStep + 1, code, serverStep, 0)).toEqual({
      ok: false,
      reason: 'step_out_of_range',
    });
  });

  it('device clock wrong by ±2 min still accepted after offset calibration', async () => {
    const serverNow = 1_780_000_012_345;
    for (const deviceError of [-120_000, 120_000]) {
      // Mosque device: its clock is off; offsetMs = serverNow - deviceNow from the `time` function.
      const mosqueDeviceNow = serverNow + deviceError;
      const offsetMs = serverNow - mosqueDeviceNow;
      const shownStep = stepFor(mosqueDeviceNow, offsetMs);
      const code = await generateCode(secret, MOSQUE, shownStep);
      // Child scans up to 25 s after the code was shown; server checks against its own clock.
      for (const lag of [0, 10_000, 25_000]) {
        const result = await verifyCode(secret, MOSQUE, shownStep, code, stepFor(serverNow + lag));
        expect(result).toEqual({ ok: true });
      }
      // Without calibration a 2-minute error (4 steps) is rejected.
      const uncalibrated = stepFor(mosqueDeviceNow);
      const badCode = await generateCode(secret, MOSQUE, uncalibrated);
      expect(await verifyCode(secret, MOSQUE, uncalibrated, badCode, stepFor(serverNow))).toEqual({
        ok: false,
        reason: 'step_out_of_range',
      });
    }
  });

  it('offline scan: verified against scannedAt step', async () => {
    const scannedAtMs = Date.parse('2026-11-20T04:31:10Z');
    const step = stepFor(scannedAtMs);
    const code = await generateCode(secret, MOSQUE, step);
    expect(await verifyCode(secret, MOSQUE, step, code, stepFor(scannedAtMs))).toEqual({
      ok: true,
    });
  });

  it('rejects a wrong code, another mosque or another secret', async () => {
    const code = await generateCode(secret, MOSQUE, serverStep);
    const flipped = (code[0] === 'A' ? 'B' : 'A') + code.slice(1);
    expect(await verifyCode(secret, MOSQUE, serverStep, flipped, serverStep)).toEqual({
      ok: false,
      reason: 'bad_code',
    });
    expect(await verifyCode(secret, 'another', serverStep, code, serverStep)).toEqual({
      ok: false,
      reason: 'bad_code',
    });
    expect(await verifyCode(otherSecret, MOSQUE, serverStep, code, serverStep)).toEqual({
      ok: false,
      reason: 'bad_code',
    });
  });

  it('never throws on malformed scanned input', async () => {
    const code = await generateCode(secret, MOSQUE, serverStep);
    const bad: Array<[unknown, unknown]> = [
      [serverStep, code.toLowerCase()],
      [serverStep, code.slice(0, 12)],
      [serverStep, code + 'A'],
      [serverStep, ''],
      [serverStep, null],
      [serverStep, 12345],
      [-1, code],
      [1.5, code],
      [NaN, code],
      ['59333333', code],
      [Number.MAX_SAFE_INTEGER + 2, code],
    ];
    for (const [step, c] of bad) {
      expect(await verifyCode(secret, MOSQUE, step as number, c as string, serverStep)).toEqual({
        ok: false,
        reason: 'malformed',
      });
    }
    expect(await verifyCode(secret, MOSQUE, serverStep, code, NaN)).toEqual({
      ok: false,
      reason: 'step_out_of_range',
    });
  });

  it('throws only for a bad secret', async () => {
    await expect(verifyCode(new Uint8Array(16), MOSQUE, 1, 'AAAAAAAAAAAAA', 1)).rejects.toThrow(
      RangeError,
    );
  });
});
