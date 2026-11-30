import type { SupabaseClient } from '@supabase/supabase-js';
import {
  isTransientStatus,
  isValidTimeZone,
  parseFajrTime,
  windowStatus,
  type FajrMode,
  type SendResult,
  type SubmitScan,
} from '@rijal/core';
import { db, type ChildRow, type MosqueRow } from './db';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

let clientPromise: Promise<SupabaseClient | null> | null = null;

/**
 * The Supabase client, loaded on first use so supabase-js stays out of the first bundle (C-06).
 * null when the env is not configured (the app then works fully offline) or the chunk cannot load.
 */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (!url || !anonKey) return Promise.resolve(null);
  clientPromise ??= import('@supabase/supabase-js')
    .then((m) => m.createClient(url, anonKey))
    .catch(() => {
      clientPromise = null; // try again next time
      return null;
    });
  return clientPromise;
}

let userPromise: Promise<string | null> | null = null;

/** Current auth user id; signs in anonymously on first launch. Never throws; null when offline. */
export function ensureUserId(): Promise<string | null> {
  if (!url || !anonKey) return Promise.resolve(null);
  if (!userPromise) {
    userPromise = (async () => {
      try {
        const supabase = await getSupabase();
        if (!supabase) return null;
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
    await (await getSupabase())?.auth.signOut({ scope: 'local' });
  } catch {
    // ignore
  }
}

let guardianReady: string | null = null;

/** How an upload ended (D-6): ok, a transient failure (network/5xx: retry) or a permanent one (4xx). */
type UploadKind = 'ok' | 'transient' | 'permanent';

const kindOf = (error: { code?: string } | null, status: number): UploadKind => {
  if (!error || error.code === '23505') return 'ok'; // duplicate key = already on the server
  return isTransientStatus(status) ? 'transient' : 'permanent';
};

async function ensureGuardian(userId: string): Promise<UploadKind> {
  const supabase = await getSupabase();
  if (!supabase) return 'transient';
  if (guardianReady === userId) return 'ok';
  const { error, status } = await supabase.from('guardians').insert({});
  const kind = kindOf(error, status);
  if (kind === 'ok') guardianReady = userId;
  return kind;
}

/** Child ids whose upload failed in the last push, by kind (D-6). */
export interface PushOutcome {
  transient: Set<string>;
  permanent: Set<string>;
}

let pushing: Promise<PushOutcome> = Promise.resolve({ transient: new Set(), permanent: new Set() });

/**
 * Best-effort upload of children not yet on the server. Serialised; never throws.
 * Reports which children failed and how: a permanent (4xx) failure must not keep the sync from
 * counting as clean (D-6), a transient one (network/5xx) does.
 */
export function pushUnsyncedChildren(): Promise<PushOutcome> {
  pushing = pushing.then(async () => {
    const out: PushOutcome = { transient: new Set(), permanent: new Set() };
    let pending: ChildRow[] = [];
    try {
      pending = (await db.children.toArray()).filter((c) => !c.synced);
      if (pending.length === 0) return out;
      const userId = await ensureUserId();
      const guardian = userId ? await ensureGuardian(userId) : 'transient';
      if (!userId || guardian !== 'ok') {
        for (const c of pending)
          out[guardian === 'permanent' ? 'permanent' : 'transient'].add(c.id);
        return out;
      }
      for (const c of pending) {
        const kind = await pushChild(c, userId);
        if (kind !== 'ok') out[kind].add(c.id);
      }
    } catch {
      // stays synced:false, retried later
      for (const c of pending) if (!out.permanent.has(c.id)) out.transient.add(c.id);
    }
    return out;
  });
  return pushing;
}

async function pushChild(c: ChildRow, userId: string): Promise<UploadKind> {
  const supabase = await getSupabase();
  if (!supabase) return 'transient';
  const { error, status } = await supabase.from('children').insert({
    id: c.id,
    first_name: c.firstName,
    father_name: c.fatherName,
    age: c.age,
    country: c.country,
    primary_mosque_id: c.primaryMosqueId,
  });
  const kind = kindOf(error, status);
  if (kind !== 'ok') return kind;
  // A fresh insert carries the primary mosque; after a duplicate the server copy may be older.
  const patch: Partial<ChildRow> = { guardianId: userId, synced: true };
  if (!error) patch.primaryPending = false;
  await db.children.update(c.id, patch);
  return 'ok';
}

/**
 * D-9/D-10: pushes every changed primary mosque (`primaryPending`) of children already on the server.
 * The flag is cleared once the server answered; a network/5xx failure keeps it for the next sync.
 * Never throws.
 */
export async function pushPendingPrimaries(): Promise<void> {
  try {
    const todo = (await db.children.toArray()).filter((c) => c.synced && c.primaryPending);
    if (todo.length === 0) return;
    const supabase = await getSupabase();
    if (!supabase || !(await ensureUserId())) return;
    for (const c of todo) {
      const { error, status } = await supabase
        .from('children')
        .update({ primary_mosque_id: c.primaryMosqueId })
        .eq('id', c.id);
      if (error && isTransientStatus(status)) continue; // retried on the next sync
      // ok, or a permanent refusal (e.g. a mosque the server does not know): stop retrying.
      const fresh = await db.children.get(c.id);
      if (fresh && fresh.primaryMosqueId === c.primaryMosqueId) {
        await db.children.update(c.id, { primaryPending: false });
      }
    }
  } catch {
    // retried on the next sync
  }
}

type MosqueApiRow = {
  id: string;
  name: string;
  time_zone: string;
  fajr_time: string;
  lat?: number;
  lng?: number;
  fajr_mode?: FajrMode;
  fajr_method?: string;
  fajr_offset_min?: number;
};

const MOSQUE_SELECT = 'id,name,time_zone,fajr_time,lat,lng,fajr_mode,fajr_method,fajr_offset_min';

/** Server row -> cached row, or null when its data would break the offline window check. */
function toMosqueRow(row: MosqueApiRow): MosqueRow | null {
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
}

/** Approved mosques are readable by any signed-in user. Returns null when unknown or unreachable. */
export async function fetchMosque(id: string): Promise<MosqueRow | null> {
  try {
    if (!navigator.onLine) return null;
    const supabase = await getSupabase();
    if (!supabase) return null;
    if (!(await ensureUserId())) return null;
    // A scan must never wait long for the network (offline-first): give up after a few seconds.
    const { data, error } = await supabase
      .from('mosques')
      .select(MOSQUE_SELECT)
      .eq('id', id)
      .abortSignal(AbortSignal.timeout(4000));
    const row = data?.[0] as MosqueApiRow | undefined;
    if (error || !row) return null;
    return toMosqueRow(row);
  } catch {
    return null;
  }
}

/** Fresh copies of the given mosques (only the valid ones), or null when unreachable. */
export async function fetchMosques(ids: string[]): Promise<MosqueRow[] | null> {
  try {
    const supabase = await getSupabase();
    if (!supabase || ids.length === 0) return null;
    if (!(await ensureUserId())) return null;
    const { data, error } = await supabase.from('mosques').select(MOSQUE_SELECT).in('id', ids);
    if (error || !Array.isArray(data)) return null;
    return (data as MosqueApiRow[]).map(toMosqueRow).filter((m): m is MosqueRow => m !== null);
  } catch {
    return null;
  }
}

/** POST one batch to the `submit-scans` Edge Function with the user's session. Never throws. */
export async function postSubmitScans(scans: SubmitScan[]): Promise<SendResult> {
  try {
    const supabase = await getSupabase();
    if (!supabase || !url || !anonKey) return { kind: 'network' };
    if (!(await ensureUserId())) return { kind: 'network' };
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { kind: 'network' };
    const res = await fetch(`${url}/functions/v1/submit-scans`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ scans }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return { kind: 'http', status: res.status };
    return { kind: 'ok', body: (await res.json()) as unknown };
  } catch {
    return { kind: 'network' };
  }
}

/** Server time (ms) from the `time` Edge Function, or null on any failure. */
export async function fetchServerNow(timeoutMs = 5000): Promise<{
  serverNow: number;
  sentAt: number;
  receivedAt: number;
} | null> {
  try {
    if (!url || !anonKey) return null;
    const t0 = Date.now();
    const res = await fetch(`${url}/functions/v1/time`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { now?: unknown };
    if (typeof body.now !== 'number' || !Number.isFinite(body.now)) return null;
    return { serverNow: body.now, sentAt: t0, receivedAt: Date.now() };
  } catch {
    return null;
  }
}
