import { addDays, computeStreak, windowStatus, type Streak, type WindowStatus } from '@rijal/core';
import { db, type ChildRow, type MosqueRow } from './db';
import { deviceTimeZone } from './platform';

export type DayState = 'confirmed' | 'pending' | 'none';

export interface ChildView {
  streak: Streak;
  today: WindowStatus;
  week: { date: string; state: DayState }[]; // oldest first, last = today
}

/** Zone per CONTRACTS: primary mosque, else mosque of the last attendance, else the device zone. */
export async function childView(child: ChildRow, nowMs: number): Promise<ChildView> {
  const rows = await db.attendance.where('childId').equals(child.id).toArray();
  let mosque: MosqueRow | undefined;
  if (child.primaryMosqueId) mosque = await db.mosques.get(child.primaryMosqueId);
  if (!mosque && rows.length > 0) {
    const last = rows.reduce((a, b) => (a.scannedAt >= b.scannedAt ? a : b));
    mosque = await db.mosques.get(last.mosqueId);
  }
  // The cached MosqueRow is a full WindowConfig (daily Fajr, D35); without a mosque, a fixed default.
  const cfg = mosque ?? { timeZone: deviceTimeZone(), fajrTime: '05:00' };
  const today = windowStatus(new Date(nowMs), cfg);
  const streak = computeStreak(rows, today);
  const byDate = new Map<string, DayState>();
  for (const r of rows) {
    if (r.status === 'rejected') continue;
    if (r.status === 'confirmed' || !byDate.has(r.date)) byDate.set(r.date, r.status);
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today.date, i - 6);
    return { date, state: byDate.get(date) ?? 'none' };
  });
  return { streak, today, week };
}
