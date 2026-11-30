import { isInWindow, localDateFor, parseQR } from '@rijal/core';
import { db, type AttendanceRow, type ChildRow, type MosqueRow } from './db';
import { isClockCalibrated, nowMs, refreshClock } from './clock';
import { deviceLocalDate } from './platform';
import { fetchMosque } from './supabase';

/** D-4: how long a scan may wait for the `time` function when the clock was never calibrated. */
const SCAN_CLOCK_TIMEOUT_MS = 2500;

export interface ReadyScan {
  kind: 'ready';
  mosqueId: string;
  mosque: MosqueRow | null;
  step: number;
  code: string;
  date: string;
  scannedAt: string;
  /** D-4: false when the phone clock could not be checked against the server before this scan. */
  clockChecked: boolean;
}

export type ScanPrep = { kind: 'invalid' } | { kind: 'card' } | { kind: 'outside' } | ReadyScan;

/** Parse the decoded text and decide what to do. Stores nothing. */
export async function prepareScan(text: string): Promise<ScanPrep> {
  const parsed = parseQR(text);
  if (!parsed.ok) return { kind: 'invalid' };
  if (parsed.payload.kind === 'card') return { kind: 'card' };
  const { mosqueId, step, code } = parsed.payload;

  // D-4: a phone that never reached the `time` function retries it now (short), so the scan time
  // the server checks against the QR step is the true time.
  if (!isClockCalibrated() && navigator.onLine) await refreshClock(SCAN_CLOCK_TIMEOUT_MS);

  let mosque: MosqueRow | null = (await db.mosques.get(mosqueId)) ?? null;
  if (!mosque) {
    mosque = await fetchMosque(mosqueId);
    if (mosque) await db.mosques.put(mosque);
  }
  const now = nowMs();
  if (mosque && !isInWindow(new Date(now), mosque)) return { kind: 'outside' };
  const date = mosque ? localDateFor(new Date(now), mosque) : deviceLocalDate(now);
  return {
    kind: 'ready',
    mosqueId,
    mosque,
    step,
    code,
    date,
    scannedAt: new Date(now).toISOString(),
    clockChecked: isClockCalibrated(),
  };
}

export interface CommitResult {
  added: ChildRow[];
  already: ChildRow[];
  /** The new pending row of each added child (for Undo, D-3). */
  rowIds: Record<string, string>;
}

/**
 * One pending row per (child, date); a repeat the same day is a no-op.
 * A day the server REJECTED does not count (D-2): a new pending row is created and the rejected
 * row is kept for history.
 */
export async function commitScan(scan: ReadyScan, chosen: ChildRow[]): Promise<CommitResult> {
  const added: ChildRow[] = [];
  const already: ChildRow[] = [];
  const rowIds: Record<string, string> = {};
  await db.transaction('rw', db.attendance, db.children, async () => {
    for (const child of chosen) {
      const existing = await db.attendance
        .where('[childId+date]')
        .equals([child.id, scan.date])
        .filter((r) => r.status !== 'rejected')
        .first();
      if (existing) {
        already.push(child);
        continue;
      }
      const row: AttendanceRow = {
        id: crypto.randomUUID(),
        childId: child.id,
        mosqueId: scan.mosqueId,
        date: scan.date,
        source: 'child_scan',
        scannedAt: scan.scannedAt,
        totpStep: scan.step,
        totpCode: scan.code,
        status: 'pending',
      };
      if (!scan.clockChecked) row.clockUnchecked = true;
      await db.attendance.add(row);
      rowIds[child.id] = row.id;
      added.push(child);
      // D-9: the first scan links the child to this mosque at once, cached or not; the sync pushes it.
      const fresh = await db.children.get(child.id);
      if (fresh && !fresh.primaryMosqueId) {
        await db.children.update(child.id, {
          primaryMosqueId: scan.mosqueId,
          primaryPending: true,
        });
      }
    }
  });
  return { added, already, rowIds };
}

/** The attendance date "now" for a row's mosque (mosque zone when cached, else the device date). */
async function todayFor(mosqueId: string, now: number): Promise<string> {
  const mosque = await db.mosques.get(mosqueId);
  if (mosque) {
    try {
      return localDateFor(new Date(now), mosque);
    } catch {
      // bad cached data: fall back to the device date
    }
  }
  return deviceLocalDate(now);
}

/** D-3: true when the row is still pending and is from today (mosque date): it may be undone. */
export async function isUndoable(row: AttendanceRow | undefined, now: number): Promise<boolean> {
  if (!row || row.status !== 'pending') return false;
  return row.date === (await todayFor(row.mosqueId, now));
}

/** D-3: the child's pending row from today, if any (for the Undo on Home). */
export async function undoableRowFor(childId: string, now: number): Promise<string | null> {
  const rows = await db.attendance.where('childId').equals(childId).toArray();
  for (const r of rows) if (await isUndoable(r, now)) return r.id;
  return null;
}
