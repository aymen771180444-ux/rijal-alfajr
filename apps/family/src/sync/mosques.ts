import { db } from '../lib/db';
import { fetchMosques } from '../lib/supabase';

/**
 * Refreshes every cached mosque (time zone, Fajr mode/method/offset, lat/lng, fajr time) so the
 * offline window check follows the imam's latest settings. Best effort; never throws.
 */
export async function refreshCachedMosques(): Promise<void> {
  try {
    const ids = (await db.mosques.toCollection().primaryKeys()) as string[];
    if (ids.length === 0) return;
    const fresh = await fetchMosques(ids);
    if (fresh && fresh.length > 0) await db.mosques.bulkPut(fresh);
  } catch {
    // keep the cached copies
  }
}
