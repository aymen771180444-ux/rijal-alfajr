// Shared helpers for Edge Functions (Deno). No business logic here: TOTP / window / QR logic is imported
// from packages/core so the server and the apps run the exact same code.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.45.4';

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Max-Age': '86400',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

/** Handles CORS preflight and non-POST methods. Returns a Response to send, or null to continue. */
export function preflight(req: Request): Response | null {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  return null;
}

/** Service-role client. The key is injected by the Edge runtime and never leaves the server. */
export function serviceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Verifies the caller's user JWT with the Auth server and returns the user id, or null. */
export async function getCallerId(req: Request, admin: SupabaseClient): Promise<string | null> {
  const header = req.headers.get('Authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return null;
  const { data, error } = await admin.auth.getUser(match[1]);
  if (error || !data?.user?.id) return null;
  return data.user.id;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(v: unknown): v is string {
  return typeof v === 'string' && UUID_RE.test(v);
}

/** PostgREST returns bytea as "\x<hex>". Returns null when the value is not valid hex. */
export function byteaToBytes(v: unknown): Uint8Array | null {
  if (typeof v !== 'string') return null;
  const hex = v.startsWith('\\x') ? v.slice(2) : v;
  if (hex.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export interface MosqueRow {
  id: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  time_zone: string;
  fajr_time: string;
  // Daily Fajr (D35, C-08)
  lat: number;
  lng: number;
  fajr_mode: 'auto' | 'fixed';
  fajr_method: string;
  fajr_offset_min: number;
}

/** Columns both functions read for a mosque (window check needs the full daily-Fajr config). */
export const MOSQUE_COLS =
  'id, status, time_zone, fajr_time, lat, lng, fajr_mode, fajr_method, fajr_offset_min';

/** Maps a mosques row to the config packages/core window functions expect (plain field mapping). */
export function windowConfigOf(m: MosqueRow): {
  timeZone: string;
  fajrTime: string;
  fajrMode: 'auto' | 'fixed';
  lat: number;
  lng: number;
  fajrMethod: string;
  fajrOffsetMin: number;
} {
  return {
    timeZone: m.time_zone,
    fajrTime: m.fajr_time,
    fajrMode: m.fajr_mode,
    lat: m.lat,
    lng: m.lng,
    fajrMethod: m.fajr_method,
    fajrOffsetMin: m.fajr_offset_min,
  };
}

/** Inserts one attendance row; on (child_id, date) conflict returns the existing row (idempotent no-op). */
export async function insertAttendance(
  admin: SupabaseClient,
  row: Record<string, unknown> & { id: string; child_id: string; date: string },
): Promise<
  | { kind: 'inserted' }
  | { kind: 'duplicate'; id: string; status: string; date: string }
  | { kind: 'id_conflict' }
  | { kind: 'error'; message: string }
> {
  const { error } = await admin.from('attendance').insert(row);
  if (!error) return { kind: 'inserted' };
  if (error.code !== '23505') return { kind: 'error', message: error.message };
  const { data, error: readError } = await admin
    .from('attendance')
    .select('id, status, date')
    .eq('child_id', row.child_id)
    .eq('date', row.date)
    .maybeSingle();
  if (readError) return { kind: 'error', message: readError.message };
  // The unique key that fired was the primary key of a row for another child/date.
  if (!data) return { kind: 'id_conflict' };
  return { kind: 'duplicate', id: data.id, status: data.status, date: data.date };
}
