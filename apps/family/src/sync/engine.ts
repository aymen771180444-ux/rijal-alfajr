// Family-app sync driver (CONTRACTS: Sync). The queue logic lives in @rijal/core (`runSync` & co);
// this file wires it to Dexie, the `submit-scans` / `time` Edge Functions and the app lifecycle.
// Pending rows are only ever updated from a server answer, never deleted here.
import {
  initialSyncState,
  isSyncStale,
  nextSyncState,
  primarySwitchTarget,
  runSync,
  shouldAttempt,
  SYNC_INTERVAL_MS,
  type RowUpdate,
  type SyncState,
} from '@rijal/core';
import { db, getMeta, setMeta } from '../lib/db';
import { clockOffsetMs, isClockCalibrated, loadClock, nowMs, refreshClock } from '../lib/clock';
import { isUndoable } from '../lib/scan';
import {
  ensureUserId,
  postSubmitScans,
  pushPendingPrimaries,
  pushUnsyncedChildren,
} from '../lib/supabase';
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

/** Ids of the rows being sent right now: they can no longer be undone (D-3). */
let inFlight = new Set<string>();

/**
 * D-3 (C-10): deletes a child's scan of today while it is still pending and not being sent.
 * Never deletes a confirmed (or rejected) row. If it was the child's only day and it set his primary
 * mosque (D-9), the link is undone too. Returns false when the row could not be undone.
 */
export async function undoPendingScan(rowId: string): Promise<boolean> {
  return db.transaction('rw', [db.attendance, db.children, db.mosques], async () => {
    const row = await db.attendance.get(rowId);
    if (inFlight.has(rowId) || !(await isUndoable(row, nowMs()))) return false;
    await db.attendance.delete(rowId);
    const left = await db.attendance
      .where('childId')
      .equals(row!.childId)
      .filter((r) => r.status !== 'rejected')
      .count();
    const child = await db.children.get(row!.childId);
    if (left === 0 && child?.primaryMosqueId === row!.mosqueId) {
      await db.children.update(child.id, { primaryMosqueId: null, primaryPending: true });
    }
    return true;
  });
}

/**
 * D-4: rows scanned before the phone clock was ever calibrated carry the raw device time. Once an
 * offset is known, correct them (the device clock error is assumed unchanged since the scan).
 */
async function fixUncheckedRows(): Promise<void> {
  if (!isClockCalibrated()) return;
  const offset = clockOffsetMs();
  await db.transaction('rw', db.attendance, async () => {
    const rows = await db.attendance.filter((r) => r.clockUnchecked === true).toArray();
    for (const r of rows) {
      if (r.status !== 'pending') {
        await db.attendance.update(r.id, { clockUnchecked: false });
        continue;
      }
      const at = Date.parse(r.scannedAt);
      const scannedAt = Number.isFinite(at) ? new Date(at + offset).toISOString() : r.scannedAt;
      await db.attendance.update(r.id, { scannedAt, clockUnchecked: false });
    }
  });
}

/** D-10 (D21): after rows are confirmed, move a child to his new primary mosque when the rule says so. */
async function applyPrimarySwitch(): Promise<void> {
  const kids = await db.children.toArray();
  for (const c of kids) {
    if (!c.primaryMosqueId) continue;
    const rows = await db.attendance.where('childId').equals(c.id).toArray();
    const target = primarySwitchTarget(c.primaryMosqueId, rows);
    if (target) await db.children.update(c.id, { primaryMosqueId: target, primaryPending: true });
  }
}

async function runOnce(): Promise<void> {
  // D-4: every sync re-checks the clock (also the first one ever), then fixes uncalibrated scans.
  const serverNow = await refreshClock();
  await fixUncheckedRows();
  // The server only accepts scans for children it knows: upload new children first and hold back
  // the scans of children still unknown (they stay pending and are retried).
  await ensureUserId();
  const pushed = await pushUnsyncedChildren();
  const known = new Set((await db.children.toArray()).filter((c) => c.synced).map((c) => c.id));
  let heldBack: string[] = [];
  try {
    const res = await runSync({
      load: () =>
        // Read and mark "in flight" in one write transaction, so an Undo either runs before (the row
        // is gone) or after (the row is protected) — never in between.
        db.transaction('rw', db.attendance, async () => {
          const rows = await db.attendance.where('status').equals('pending').toArray();
          // D-6: a child refused for good (4xx) is still retried, but does not make the sync "not clean";
          // only a network/5xx failure does.
          // D-4: a scan with an uncorrected device time is never sent (the server would reject it for
          // good as step_out_of_range); it waits, pending, for the first calibration.
          heldBack = rows
            .filter(
              (r) =>
                r.clockUnchecked === true ||
                (!known.has(r.childId) && !pushed.permanent.has(r.childId)),
            )
            .map((r) => r.id);
          const send = rows.filter((r) => known.has(r.childId) && r.clockUnchecked !== true);
          inFlight = new Set(send.map((r) => r.id));
          return send;
        }),
      send: postSubmitScans,
      apply: applyUpdates,
      ping: () => Promise.resolve(serverNow),
    });
    res.retry.push(...heldBack);
    const now = nowMs();
    const prevLast = state.lastSyncAt;
    state = nextSyncState(state, res, now, Math.random());
    // Written only when a clean sync moved it (a failed run never rewrites the stored value).
    if (state.lastSyncAt !== null && state.lastSyncAt !== prevLast) {
      await setMeta(LAST_SYNC_KEY, state.lastSyncAt);
    }
    clearTimeout(retryTimer);
    if (state.nextAttemptAt !== null) {
      retryTimer = setTimeout(() => void syncNow(), Math.max(0, state.nextAttemptAt - now));
    }
  } finally {
    inFlight = new Set();
  }
  // D-9/D-10: primary mosque links (first scan, automatic switch) reach the server.
  await applyPrimarySwitch();
  await pushPendingPrimaries();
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

/** On start and on `online`: fresh mosque settings, then the queue (which also refreshes the clock). */
async function onConnect(): Promise<void> {
  await loadSyncState();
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
