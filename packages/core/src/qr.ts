// QR payloads (docs/CONTRACTS.md):
//   mosque rotating code: `RAF1|<mosqueId>|<step>|<code>`   (error correction M)
//   pocket card:          `RAFC1|<childId>`                 (error correction H)
//
// Self-contained: NO imports, so Deno (Supabase Edge Functions) can load this file directly.

export const MOSQUE_QR_PREFIX = 'RAF1';
export const CARD_QR_PREFIX = 'RAFC1';
export const MOSQUE_QR_ECC = 'M' as const;
export const CARD_QR_ECC = 'H' as const;

// Ids are uuids in practice; accept any short url-safe token so ids never break the format.
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const STEP_RE = /^(0|[1-9][0-9]{0,15})$/;
const CODE_RE = /^[A-Z2-7]{13}$/;

export interface MosqueQR {
  kind: 'mosque';
  mosqueId: string;
  step: number;
  code: string;
}

export interface CardQR {
  kind: 'card';
  childId: string;
}

export type QRPayload = MosqueQR | CardQR;

export type ParseQRError =
  | 'not_a_string'
  | 'empty'
  | 'unknown_prefix'
  | 'wrong_field_count'
  | 'bad_id'
  | 'bad_step'
  | 'bad_code';

export type ParseQRResult = { ok: true; payload: QRPayload } | { ok: false; error: ParseQRError };

export function encodeMosqueQR(mosqueId: string, step: number, code: string): string {
  if (!ID_RE.test(mosqueId)) throw new RangeError('encodeMosqueQR: invalid mosqueId');
  if (!Number.isSafeInteger(step) || step < 0) throw new RangeError('encodeMosqueQR: invalid step');
  if (!CODE_RE.test(code)) throw new RangeError('encodeMosqueQR: invalid code');
  return `${MOSQUE_QR_PREFIX}|${mosqueId}|${step}|${code}`;
}

export function encodeCardQR(childId: string): string {
  if (!ID_RE.test(childId)) throw new RangeError('encodeCardQR: invalid childId');
  return `${CARD_QR_PREFIX}|${childId}`;
}

/** Parses any scanned text. Never throws; returns a typed payload or an error code. */
export function parseQR(input: unknown): ParseQRResult {
  if (typeof input !== 'string') return { ok: false, error: 'not_a_string' };
  const text = input.trim();
  if (text.length === 0) return { ok: false, error: 'empty' };
  const parts = text.split('|');
  const prefix = parts[0];

  if (prefix === MOSQUE_QR_PREFIX) {
    if (parts.length !== 4) return { ok: false, error: 'wrong_field_count' };
    const [, mosqueId, stepText, code] = parts as [string, string, string, string];
    if (!ID_RE.test(mosqueId)) return { ok: false, error: 'bad_id' };
    if (!STEP_RE.test(stepText)) return { ok: false, error: 'bad_step' };
    const step = Number(stepText);
    if (!Number.isSafeInteger(step)) return { ok: false, error: 'bad_step' };
    if (!CODE_RE.test(code)) return { ok: false, error: 'bad_code' };
    return { ok: true, payload: { kind: 'mosque', mosqueId, step, code } };
  }

  if (prefix === CARD_QR_PREFIX) {
    if (parts.length !== 2) return { ok: false, error: 'wrong_field_count' };
    const childId = parts[1] as string;
    if (!ID_RE.test(childId)) return { ok: false, error: 'bad_id' };
    return { ok: true, payload: { kind: 'card', childId } };
  }

  return { ok: false, error: 'unknown_prefix' };
}

// ---- C-15 demo mode ------------------------------------------------------------------------------
// The mosque app's demo screen shows `RAFD1|<step>`: a code that belongs to NO mosque. parseQR() does
// not accept it (unknown prefix), so the server can never count it; the family app recognises it and
// shows a "demo" result without saving anything. Real mosques keep their window rule untouched.
export const DEMO_QR_PREFIX = 'RAFD1';

export function encodeDemoQR(step: number): string {
  if (!Number.isSafeInteger(step) || step < 0) throw new RangeError('encodeDemoQR: invalid step');
  return `${DEMO_QR_PREFIX}|${step}`;
}

export function isDemoQR(input: unknown): boolean {
  if (typeof input !== 'string') return false;
  const parts = input.trim().split('|');
  return parts.length === 2 && parts[0] === DEMO_QR_PREFIX && STEP_RE.test(parts[1]!);
}
