// Rotating mosque code (docs/CONTRACTS.md, "Rotating code").
//
// step = floor((nowUtcMs + clockOffsetMs) / 30000)
// code = base32(first 8 bytes of HMAC-SHA256(secret, `${mosqueId}:${step}`))  -> 13 chars, uppercase
//
// Self-contained: NO imports. Uses only Web Crypto (globalThis.crypto.subtle) and TextEncoder,
// so the same file runs in browsers, Node 20+ and Deno (Supabase Edge Functions).

export const STEP_MS = 30_000;
export const SECRET_BYTES = 32;
export const CODE_LENGTH = 13;
/** Accepted distance between the scanned step and the server step (D5: ±1 step). */
export const DEFAULT_STEP_TOLERANCE = 1;

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const CODE_RE = /^[A-Z2-7]{13}$/;

/** Time step for an instant. `clockOffsetMs = serverNow - deviceNow` (0 on the server). */
export function stepFor(nowUtcMs: number, clockOffsetMs = 0): number {
  const t = nowUtcMs + clockOffsetMs;
  if (!Number.isFinite(t)) throw new RangeError('stepFor: time must be a finite number');
  return Math.floor(t / STEP_MS);
}

/** RFC 4648 base32 (A-Z, 2-7), no padding. 8 bytes -> 13 chars. */
export function base32Encode(bytes: Uint8Array): string {
  let out = '';
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = ((buffer << 8) | byte) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(buffer >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(buffer << (5 - bits)) & 31];
  return out;
}

function assertSecret(secret: Uint8Array): void {
  if (!(secret instanceof Uint8Array) || secret.length !== SECRET_BYTES) {
    throw new RangeError(`secret must be a Uint8Array of ${SECRET_BYTES} bytes`);
  }
}

function isValidStep(step: unknown): step is number {
  return typeof step === 'number' && Number.isSafeInteger(step) && step >= 0;
}

/**
 * Code shown by the mosque device for `step`.
 * Throws RangeError for a bad secret (not 32 bytes), empty mosqueId or invalid step:
 * these are programming/config errors, never user input.
 */
export async function generateCode(
  secret: Uint8Array,
  mosqueId: string,
  step: number,
): Promise<string> {
  assertSecret(secret);
  if (typeof mosqueId !== 'string' || mosqueId.length === 0) {
    throw new RangeError('mosqueId must be a non-empty string');
  }
  if (!isValidStep(step)) throw new RangeError('step must be a non-negative safe integer');
  const subtle = globalThis.crypto.subtle;
  // Copy into fresh ArrayBuffer-backed arrays (BufferSource typing, and no shared memory).
  const key = await subtle.importKey(
    'raw',
    new Uint8Array(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const message = new TextEncoder().encode(`${mosqueId}:${step}`);
  const mac = new Uint8Array(await subtle.sign('HMAC', key, message));
  return base32Encode(mac.subarray(0, 8));
}

export type VerifyCodeResult =
  { ok: true } | { ok: false; reason: 'malformed' | 'step_out_of_range' | 'bad_code' };

/** Constant-time comparison of two equal-length ASCII strings. */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Server-side check of a scanned code.
 * - `step`, `code`: from the scanned QR (untrusted).
 * - `serverStep`: `stepFor(serverNowMs)` for online scans, or `stepFor(Date.parse(scannedAt))`
 *   for offline scans (the 7-day `scannedAt` limit is checked by the caller).
 * Valid iff `code` equals the recomputed code for `step` and `|step - serverStep| <= tolerance`.
 * Never throws on untrusted input (step/code); throws RangeError only for a bad secret/mosqueId.
 */
export async function verifyCode(
  secret: Uint8Array,
  mosqueId: string,
  step: number,
  code: string,
  serverStep: number,
  tolerance: number = DEFAULT_STEP_TOLERANCE,
): Promise<VerifyCodeResult> {
  assertSecret(secret);
  if (!isValidStep(step) || typeof code !== 'string' || !CODE_RE.test(code)) {
    return { ok: false, reason: 'malformed' };
  }
  if (!Number.isFinite(serverStep) || Math.abs(step - serverStep) > tolerance) {
    return { ok: false, reason: 'step_out_of_range' };
  }
  const expected = await generateCode(secret, mosqueId, step);
  return timingSafeEqual(expected, code) ? { ok: true } : { ok: false, reason: 'bad_code' };
}
