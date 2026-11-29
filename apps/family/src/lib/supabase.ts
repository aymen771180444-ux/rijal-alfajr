import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isValidTimeZone, parseFajrTime, windowStatus, type FajrMode } from '@rijal/core';
import { db, type ChildRow, type MosqueRow } from './db';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** null when the env is not configured: the app then works fully offline. */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null;

let userPromise: Promise<string | null> | null = null;

/** Current auth user id; signs in anonymously on first launch. Never throws; null when offline. */
export function ensureUserId(): Promise<string | null> {
  if (!supabase) return Promise.resolve(null);
  if (!userPromise) {
    userPromise = (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session) return data.session.user.id;
        const res = await supabase.auth.signInAnonymously();
        return res.data.user?.id ?? null;
      } catch {
        return null;
      }
    })().then((id) => {
      if (!id) userPromise = null; // retry next time
      return id;
    });
  }
  return userPromise;
}

export async function signOutLocal(): Promise<void> {
  userPromise = null;
  guardianReady = null;
  try {
    await supabase?.auth.signOut({ scope: 'local' });
  } catch {
    // ignore
  }
}

let guardianReady: string | null = null;

async function ensureGuardian(userId: string): Promise<boolean> {
  if (!supabase) return false;
  if (guardianReady === userId) return true;
  const { error } = await supabase.from('guardians').insert({});
  if (error && error.code !== '23505') return false; // duplicate key = already exists
  guardianReady = userId;
  return true;
}

let pushing: Promise<void> = Promise.resolve();

/** Best-effort upload of children not yet on the server. Serialised; never throws. */
export function pushUnsyncedChildren(): Promise<void> {
  pushing = pushing.then(async () => {
    try {
      const pending = (await db.children.toArray()).filter((c) => !c.synced);
      if (pending.length === 0) return;
      const userId = await ensureUserId();
      if (!userId || !supabase) return;
      if (!(await ensureGuardian(userId))) return;
      for (const c of pending) await pushChild(c, userId);
    } catch {
      // stays synced:false, retried later
    }
  });
  return pushing;
}

async function pushChild(c: ChildRow, userId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('children').insert({
    id: c.id,
    first_name: c.firstName,
    father_name: c.fatherName,
    age: c.age,
    country: c.country,
    primary_mosque_id: c.primaryMosqueId,
  });
  if (error && error.code !== '23505') return;
  await db.children.update(c.id, { guardianId: userId, synced: true });
}

/** Best-effort: tell the server which mosque is the child's primary one. */
export async function pushPrimaryMosque(childId: string, mosqueId: string): Promise<void> {
  try {
    const child = await db.children.get(childId);
    if (!supabase || !child?.synced) return;
    await supabase.from('children').update({ primary_mosque_id: mosqueId }).eq('id', childId);
  } catch {
    // ignore
  }
}

/** Approved mosques are readable by any signed-in user. Returns null when unknown or unreachable. */
export async function fetchMosque(id: string): Promise<MosqueRow | null> {
  try {
    if (!supabase) return null;
    if (!(await ensureUserId())) return null;
    const { data, error } = await supabase
      .from('mosques')
      .select('id,name,time_zone,fajr_time,lat,lng,fajr_mode,fajr_method,fajr_offset_min')
      .eq('id', id);
    const row = data?.[0] as
      | {
          id: string;
          name: string;
          time_zone: string;
          fajr_time: string;
          lat?: number;
          lng?: number;
          fajr_mode?: FajrMode;
          fajr_method?: string;
          fajr_offset_min?: number;
        }
      | undefined;
    if (error || !row) return null;
    if (!isValidTimeZone(row.time_zone) || parseFajrTime(row.fajr_time) === null) return null;
    const mosque: MosqueRow = {
      id: row.id,
      name: row.name,
      timeZone: row.time_zone,
      fajrTime: row.fajr_time,
    };
    // Daily Fajr (D35): cache the full config so the offline window check matches the server.
    if (row.lat !== undefined) mosque.lat = row.lat;
    if (row.lng !== undefined) mosque.lng = row.lng;
    if (row.fajr_mode !== undefined) mosque.fajrMode = row.fajr_mode;
    if (row.fajr_method !== undefined) mosque.fajrMethod = row.fajr_method;
    if (row.fajr_offset_min !== undefined) mosque.fajrOffsetMin = row.fajr_offset_min;
    try {
      windowStatus(new Date(), mosque); // throws RangeError on invalid daily-Fajr data
    } catch {
      return null;
    }
    return mosque;
  } catch {
    return null;
  }
}

/** Server time (ms) from the `time` Edge Function, or null on any failure. */
export async function fetchServerNow(): Promise<{ serverNow: number; deviceMid: number } | null> {
  try {
    if (!url || !anonKey) return null;
    const t0 = Date.now();
    const res = await fetch(`${url}/functions/v1/time`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { now?: unknown };
    if (typeof body.now !== 'number' || !Number.isFinite(body.now)) return null;
    return { serverNow: body.now, deviceMid: (t0 + Date.now()) / 2 };
  } catch {
    return null;
  }
}
