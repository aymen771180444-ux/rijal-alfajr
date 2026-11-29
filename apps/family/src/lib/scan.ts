import { isInWindow, localDateFor, parseQR, type Attendance } from '@rijal/core';
import { db, type ChildRow, type MosqueRow } from './db';
import { nowMs } from './clock';
import { deviceLocalDate } from './platform';
import { fetchMosque, pushPrimaryMosque } from './supabase';

export interface ReadyScan {
  kind: 'ready';
  mosqueId: string;
  mosque: MosqueRow | null;
  step: number;
  code: string;
  date: string;
  scannedAt: string;
}

export type ScanPrep = { kind: 'invalid' } | { kind: 'card' } | { kind: 'outside' } | ReadyScan;

/** Parse the decoded text and decide what to do. Stores nothing. */
export async function prepareScan(text: string): Promise<ScanPrep> {
  const parsed = parseQR(text);
  if (!parsed.ok) return { kind: 'invalid' };
  if (parsed.payload.kind === 'card') return { kind: 'card' };
  const { mosqueId, step, code } = parsed.payload;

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
  };
}

export interface CommitResult {
  added: ChildRow[];
  already: ChildRow[];
}

/** One pending row per (child, date); a repeat the same day is a no-op. */
export async function commitScan(scan: ReadyScan, chosen: ChildRow[]): Promise<CommitResult> {
  const added: ChildRow[] = [];
  const already: ChildRow[] = [];
  await db.transaction('rw', db.attendance, async () => {
    for (const child of chosen) {
      const existing = await db.attendance
        .where('[childId+date]')
        .equals([child.id, scan.date])
        .first();
      if (existing) {
        already.push(child);
        continue;
      }
      const row: Attendance = {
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
      await db.attendance.add(row);
      added.push(child);
    }
  });
  if (scan.mosque) {
    for (const child of added) {
      if (!child.primaryMosqueId) {
        await db.children.update(child.id, { primaryMosqueId: scan.mosqueId });
        void pushPrimaryMosque(child.id, scan.mosqueId);
      }
    }
  }
  return { added, already };
}
