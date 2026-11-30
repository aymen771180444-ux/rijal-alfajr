// Primary-mosque switch rule (D21, C-10 D-10). Pure logic: no network, no storage, no Date.now().
//
// A child moves to another primary mosque automatically after PRIMARY_SWITCH_DAYS confirmed attendance
// days at that other mosque with NO confirmed day at the current primary mosque in between
// (i.e. after the last confirmed day at the current primary). A guardian may also choose a primary
// mosque by hand; that is not this function's job.
//
// Only confirmed days count: a pending day may still be rejected by the server.
// One attendance per (child, date), so counting rows = counting days; repeated dates are counted once.
import type { LocalDate } from './types';

export const PRIMARY_SWITCH_DAYS = 14;

/** The fields the rule needs from an attendance row. */
export interface PrimaryDay {
  mosqueId: string;
  date: LocalDate;
  status: 'pending' | 'confirmed' | 'rejected';
}

/**
 * Returns the id of the mosque the child should switch to, or null to keep the current primary.
 * - No current primary (null): null (the first scan sets the primary, D-9).
 * - Several mosques qualify: the one that reached its PRIMARY_SWITCH_DAYS-th day first (earliest date);
 *   on the same date, the one with more days after the last primary day; then the smaller id (stable).
 */
export function primarySwitchTarget(
  currentPrimaryId: string | null | undefined,
  days: readonly PrimaryDay[],
  threshold: number = PRIMARY_SWITCH_DAYS,
): string | null {
  if (!currentPrimaryId) return null;
  const need = Math.max(1, Math.floor(threshold));
  const confirmed = days.filter((d) => d.status === 'confirmed');

  let lastAtPrimary = '';
  for (const d of confirmed) {
    if (d.mosqueId === currentPrimaryId && d.date > lastAtPrimary) lastAtPrimary = d.date;
  }

  // Distinct dates per other mosque, strictly after the last confirmed day at the primary.
  const byMosque = new Map<string, Set<string>>();
  for (const d of confirmed) {
    if (d.mosqueId === currentPrimaryId || d.date <= lastAtPrimary) continue;
    let set = byMosque.get(d.mosqueId);
    if (!set) byMosque.set(d.mosqueId, (set = new Set()));
    set.add(d.date);
  }

  let best: { id: string; reachedOn: string; count: number } | null = null;
  for (const [id, set] of byMosque) {
    if (set.size < need) continue;
    const reachedOn = [...set].sort()[need - 1]!;
    const cand = { id, reachedOn, count: set.size };
    if (
      !best ||
      cand.reachedOn < best.reachedOn ||
      (cand.reachedOn === best.reachedOn &&
        (cand.count > best.count || (cand.count === best.count && cand.id < best.id)))
    ) {
      best = cand;
    }
  }
  return best ? best.id : null;
}
