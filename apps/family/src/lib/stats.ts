import { addDays, computeStreak, windowStatus, type Streak, type WindowStatus } from '@rijal/core';
import { db, type ChildRow, type MosqueRow } from './db';
import { deviceTimeZone } from './platform';
import { undoableRowFor } from './scan';

export type DayState = 'confirmed' | 'pending' | 'none' | 'future';

export interface WeekDay {
  date: string;
  state: DayState;
  /** 0 = Saturday ... 6 = Friday (D38: the week strip runs Saturday to Friday). */
  index: number;
  today: boolean;
}

export interface ChildView {
  streak: Streak;
  today: WindowStatus;
  week: WeekDay[]; // Saturday ... Friday of the current week
  /** D-3: today's row of this child that may still be undone (pending, not sent), else null. */
  undoRowId: string | null;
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
  // Days since Saturday: getUTCDay() is 0 = Sunday ... 6 = Saturday.
  const sinceSaturday = (new Date(`${today.date}T12:00:00Z`).getUTCDay() + 1) % 7;
  const saturday = addDays(today.date, -sinceSaturday);
  const week = Array.from({ length: 7 }, (_, i): WeekDay => {
    const date = addDays(saturday, i);
    const future = i > sinceSaturday;
    return {
      date,
      index: i,
      today: i === sinceSaturday,
      state: future ? 'future' : (byDate.get(date) ?? 'none'),
    };
  });
  const undoRowId = await undoableRowFor(child.id, nowMs);
  return { streak, today, week, undoRowId };
}
