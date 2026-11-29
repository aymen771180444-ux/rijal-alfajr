import { defaultMethodFor, fajrOffsetFor, type FajrMode, type Mosque } from '@rijal/core';
import { SUPABASE_ANON_KEY, SUPABASE_URL, getSupabase } from './supabase';
import type { TodayRow } from './db';

interface MosqueRow {
  id: string;
  name: string;
  city: string;
  country: string;
  region: string;
  type: Mosque['type'];
  lat: number;
  lng: number;
  time_zone: string;
  fajr_time: string;
  // Daily Fajr (D35, C-08). Optional: absent (older rows / mocks) means 'fixed'.
  fajr_mode?: FajrMode;
  fajr_method?: string;
  fajr_offset_min?: number;
  status: Mosque['status'];
}

const MOSQUE_COLS =
  'id,name,city,country,region,type,lat,lng,time_zone,fajr_time,fajr_mode,fajr_method,fajr_offset_min,status';

function toMosque(r: MosqueRow): Mosque {
  return {
    id: r.id,
    name: r.name,
    city: r.city,
    country: r.country,
    region: r.region,
    type: r.type,
    lat: r.lat,
    lng: r.lng,
    timeZone: r.time_zone,
    fajrTime: r.fajr_time,
    ...(r.fajr_mode !== undefined && { fajrMode: r.fajr_mode }),
    ...(r.fajr_method !== undefined && { fajrMethod: r.fajr_method }),
    ...(r.fajr_offset_min !== undefined && { fajrOffsetMin: r.fajr_offset_min }),
    status: r.status,
  };
}

/** The mosque this user is staff of, or null (-> registration). Throws on network/server errors. */
export async function fetchMyMosque(userId: string): Promise<Mosque | null> {
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from('mosque_staff')
    .select(`role, mosques(${MOSQUE_COLS})`)
    .eq('user_id', userId)
    .limit(1);
  if (error) throw error;
  const row = (data as unknown as { mosques: MosqueRow | MosqueRow[] | null }[] | null)?.[0];
  const m = Array.isArray(row?.mosques) ? row?.mosques[0] : row?.mosques;
  return m ? toMosque(m) : null;
}

export interface NewMosque {
  id: string;
  name: string;
  city: string;
  country: string;
  region: string;
  type: Mosque['type'];
  lat: number;
  lng: number;
  time_zone: string;
  fajr_time: string;
  fajr_mode?: FajrMode;
  fajr_method?: string;
  fajr_offset_min?: number;
}

/** 'YYYY-MM-DD' calendar date of an instant in a time zone. */
export function dateInZone(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms));
}

/**
 * D35: fills the daily-Fajr columns when the caller did not choose them. Method = the country's usual
 * method; the Fajr time the imam confirmed (`fajr_time`, today) becomes the offset from today's
 * computed Fajr. If that is outside -30..+60 min (or cannot be computed) the mosque stays 'fixed'.
 */
export function withDailyFajr(m: NewMosque, nowMs: number): NewMosque {
  if (m.fajr_mode !== undefined) return m;
  const fajr_method = defaultMethodFor(m.country);
  const cfg = {
    timeZone: m.time_zone,
    fajrTime: m.fajr_time,
    fajrMode: 'auto' as const,
    lat: m.lat,
    lng: m.lng,
    fajrMethod: fajr_method,
  };
  let offset: number | null = null;
  try {
    offset = fajrOffsetFor(dateInZone(nowMs, m.time_zone), cfg, m.fajr_time);
  } catch {
    offset = null; // invalid time zone: the server will reject the row anyway
  }
  return offset === null
    ? { ...m, fajr_mode: 'fixed', fajr_method, fajr_offset_min: 0 }
    : { ...m, fajr_mode: 'auto', fajr_method, fajr_offset_min: offset };
}

export async function insertMosque(m: NewMosque): Promise<void> {
  const supabase = await getSupabase();
  const { error } = await supabase.from('mosques').insert(withDailyFajr(m, Date.now()));
  if (error) throw error;
}

/** bytea arrives from PostgREST as the string `\x<64 hex>`. */
export function parseBytea(value: unknown): Uint8Array {
  if (typeof value !== 'string') throw new Error('bad_secret');
  const hex = value.replace(/^\\x/i, '').replace(/^0x/i, '');
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error('bad_secret');
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export async function fetchSecret(mosqueId: string): Promise<Uint8Array | null> {
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from('mosque_secrets')
    .select('secret')
    .eq('mosque_id', mosqueId)
    .limit(1);
  if (error) throw error;
  const row = (data as { secret: unknown }[] | null)?.[0];
  return row ? parseBytea(row.secret) : null;
}

/** offsetMs = serverNow - deviceNow (midpoint of the request). */
export async function fetchClockOffset(): Promise<number> {
  const t0 = Date.now();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/time`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
  });
  const t1 = Date.now();
  if (!res.ok) throw new Error('time_failed');
  const body = (await res.json()) as { now?: unknown };
  if (typeof body.now !== 'number') throw new Error('time_failed');
  return body.now - Math.round((t0 + t1) / 2);
}

interface ChildEmbed {
  first_name: string;
  father_name: string;
  age: number;
}
interface AttendanceJoin {
  id: string;
  child_id?: string;
  scanned_at: string;
  children: ChildEmbed | ChildEmbed[] | null;
}

export async function fetchToday(mosqueId: string, date: string): Promise<TodayRow[]> {
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from('attendance')
    .select('id, child_id, scanned_at, children(first_name, father_name, age)')
    .eq('mosque_id', mosqueId)
    .eq('date', date)
    .order('scanned_at', { ascending: false });
  if (error) throw error;
  const rows: TodayRow[] = [];
  for (const r of (data ?? []) as unknown as AttendanceJoin[]) {
    const c = Array.isArray(r.children) ? r.children[0] : r.children;
    if (!c) continue;
    rows.push({
      id: r.id,
      ...(r.child_id && { childId: r.child_id }),
      scannedAt: r.scanned_at,
      firstName: c.first_name,
      fatherName: c.father_name,
      age: c.age,
    });
  }
  return rows;
}

export interface ChildLite {
  id: string;
  firstName: string;
  fatherName: string;
  age: number;
  country: string;
  /** The guardian account; equal to the imam's user id for children he registered (D33). */
  guardianId?: string;
}

/** Children this staff user can see (RLS): attended this mosque before, or registered by him. */
export async function fetchVisibleChildren(): Promise<ChildLite[]> {
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from('children')
    .select('id, first_name, father_name, age, country, guardian_id')
    .limit(1000);
  if (error) throw error;
  type Row = {
    id: string;
    first_name: string;
    father_name: string;
    age: number;
    country: string;
    guardian_id?: string | null;
  };
  return ((data ?? []) as Row[]).map((c) => ({
    id: c.id,
    firstName: c.first_name,
    fatherName: c.father_name,
    age: c.age,
    country: c.country,
    ...(c.guardian_id && { guardianId: c.guardian_id }),
  }));
}

export async function registerChildWithoutPhone(
  userId: string,
  mosqueId: string,
  c: { firstName: string; fatherName: string; age: number; country: string },
): Promise<string> {
  const supabase = await getSupabase();
  const g = await supabase.from('guardians').insert({});
  // Duplicate (23505) means my guardian row already exists: fine.
  if (g.error && g.error.code !== '23505') throw g.error;
  const id = crypto.randomUUID();
  const { error } = await supabase.from('children').insert({
    id,
    first_name: c.firstName.trim(),
    father_name: c.fatherName.trim(),
    age: c.age,
    country: c.country,
    primary_mosque_id: mosqueId,
    guardian_id: userId,
  });
  if (error) throw error;
  return id;
}

export type MarkResult =
  { ok: true; duplicate: boolean; name: string } | { ok: false; reason: string };

/** Calls the staff-mark Edge Function with the user JWT. Network failures become reason 'network'. */
export async function staffMark(body: {
  mosqueId: string;
  source: 'card_scan' | 'manual';
  qr?: string;
  childId?: string;
}): Promise<MarkResult> {
  try {
    const supabase = await getSupabase();
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { ok: false, reason: 'unauthorized' };
    const res = await fetch(`${SUPABASE_URL}/functions/v1/staff-mark`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ...body, id: crypto.randomUUID() }),
    });
    let json: Record<string, unknown> = {};
    try {
      json = (await res.json()) as Record<string, unknown>;
    } catch {
      /* non-JSON body */
    }
    if (res.ok && json.status === 'confirmed') {
      const c = json.child as { firstName?: string; fatherName?: string } | undefined;
      const name = [c?.firstName, c?.fatherName].filter(Boolean).join(' ');
      return { ok: true, duplicate: json.duplicate === true, name };
    }
    const reason =
      typeof json.reason === 'string'
        ? json.reason
        : res.status >= 500
          ? 'server_error'
          : 'generic';
    return { ok: false, reason };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
