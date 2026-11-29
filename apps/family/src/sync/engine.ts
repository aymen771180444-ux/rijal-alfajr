// Family-app sync driver (CONTRACTS: Sync). The queue logic lives in @rijal/core (`runSync` & co);
// this file wires it to Dexie, the `submit-scans` / `time` Edge Functions and the app lifecycle.
// Pending rows are only ever updated from a server answer, never deleted here.
import {
  initialSyncState,
  isSyncStale,
  nextSyncState,
  runSync,
  shouldAttempt,
  SYNC_INTERVAL_MS,
  type RowUpdate,
  type SyncState,
} from '@rijal/core';
import { db, getMeta, setMeta } from '../lib/db';
import { loadClock, nowMs, refreshClock } from '../lib/clock';
import { ensureUserId, postSubmitScans, pushUnsyncedChildren } from '../lib/supabase';
import { refreshCachedMosques } from './mosques';

export const LAST_SYNC_KEY = 'lastSyncAt';
export const FIRST_SEEN_KEY = 'firstSeenAt';

export interface SyncSnapshot {
  ready: boolean;
  syncing: boolean;
  lastSyncAt: number | null;
  /** 7-day rule: no successful sync for more than 7 days → new scans are blocked. */
  stale: boolean;
  /** Bumped after every run, so screens re-read their rows. */
  version: number;
}

let state: SyncState = initialSyncState();
let firstSeenAt: number | null = null;
let snapshot: SyncSnapshot = {
  ready: false,
  syncing: false,
  lastSyncAt: null,
  stale: false,
  version: 0,
};
const listeners = new Set<() => void>();
let running: Promise<void> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | undefined;

function publish(patch: Partial<SyncSnapshot> = {}) {
  snapshot = {
    ...snapshot,
    ...patch,
    lastSyncAt: state.lastSyncAt,
    stale: isSyncStale(state.lastSyncAt, firstSeenAt, nowMs()),
  };
  for (const l of listeners) l();
}

export const getSyncSnapshot = (): SyncSnapshot => snapshot;

export function subscribeSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let loading: Promise<void> | null = null;
/** Loads the saved clock offset and sync meta (offline-safe). Idempotent. */
export function loadSyncState(): Promise<void> {
  loading ??= (async () => {
    await loadClock();
    try {
      const last = await getMeta<number>(LAST_SYNC_KEY);
      state = initialSyncState(typeof last === 'number' ? last : null);
      const seen = await getMeta<number>(FIRST_SEEN_KEY);
      if (typeof seen === 'number') firstSeenAt = seen;
      else {
        firstSeenAt = nowMs();
        await setMeta(FIRST_SEEN_KEY, firstSeenAt);
      }
    } catch {
      // storage unavailable: behave as a fresh install
    }
    publish({ ready: true });
  })();
  return loading;
}

async function applyUpdates(updates: RowUpdate[]): Promise<void> {
  await db.transaction('rw', db.attendance, async () => {
    for (const u of updates) {
      const patch: { status: RowUpdate['status']; date?: string } = { status: u.status };
      if (u.date) patch.date = u.date;
      await db.attendance.update(u.id, patch);
    }
  });
}

async function runOnce(): Promise<void> {
  // The server only accepts scans for children it knows: upload new children first and hold back
  // the scans of children still unknown (they stay pending and are retried).
  await ensureUserId();
  await pushUnsyncedChildren();
  const known = new Set((await db.children.toArray()).filter((c) => c.synced).map((c) => c.id));
  let heldBack: string[] = [];
  const res = await runSync({
    load: async () => {
      const rows = await db.attendance.where('status').equals('pending').toArray();
      heldBack = rows.filter((r) => !known.has(r.childId)).map((r) => r.id);
      return rows.filter((r) => known.has(r.childId));
    },
    send: postSubmitScans,
    apply: applyUpdates,
    ping: refreshClock,
  });
  res.retry.push(...heldBack);
  const now = nowMs();
  state = nextSyncState(state, res, now, Math.random());
  if (state.lastSyncAt !== null) await setMeta(LAST_SYNC_KEY, state.lastSyncAt);
  clearTimeout(retryTimer);
  if (state.nextAttemptAt !== null) {
    retryTimer = setTimeout(() => void syncNow(), Math.max(0, state.nextAttemptAt - now));
  }
}

/**
 * Runs one sync now (single-flight). `force` skips the backoff wait: app start, `online`, a new scan,
 * or the child tapping "try again". Automatic ticks respect the backoff. Never throws.
 */
let again = false;
export function syncNow(force = false): Promise<void> {
  if (running) {
    // A forced request during a run (e.g. a new scan) runs once more right after it.
    if (force) again = true;
    return running;
  }
  running = (async () => {
    try {
      await loadSyncState();
      if (!shouldAttempt(state, nowMs(), force)) return;
      publish({ syncing: true });
      await runOnce();
    } catch {
      // a broken run changes no row; the periodic tick tries again
    } finally {
      running = null;
      publish({ syncing: false, version: snapshot.version + 1 });
    }
    if (again) {
      again = false;
      await syncNow(true);
    }
  })();
  return running;
}

/** On start and on `online`: clock offset, fresh mosque settings, then the queue. */
async function onConnect(): Promise<void> {
  await loadSyncState();
  await refreshClock();
  await refreshCachedMosques();
  await syncNow(true);
}

let started = false;
/** Starts the lifecycle: now, on every `online` event and every few minutes while open. */
export function startSync(): () => void {
  if (started) return () => undefined;
  started = true;
  const online = () => void onConnect();
  void onConnect();
  window.addEventListener('online', online);
  const tick = setInterval(() => {
    if (navigator.onLine) void syncNow();
    else publish(); // re-evaluate the 7-day rule while offline
  }, SYNC_INTERVAL_MS);
  return () => {
    started = false;
    window.removeEventListener('online', online);
    clearInterval(tick);
    clearTimeout(retryTimer);
  };
}
