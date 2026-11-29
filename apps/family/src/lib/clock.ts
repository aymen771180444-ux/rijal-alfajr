import { getMeta, setMeta } from './db';
import { fetchServerNow } from './supabase';

let offsetMs = 0;

/** Device time corrected by the last known server offset (CONTRACTS: Rotating code). */
export const nowMs = (): number => Date.now() + offsetMs;

export async function refreshClock(): Promise<void> {
  try {
    const saved = await getMeta<number>('clockOffsetMs');
    if (typeof saved === 'number') offsetMs = saved;
    const t = await fetchServerNow();
    if (t) {
      offsetMs = Math.round(t.serverNow - t.deviceMid);
      await setMeta('clockOffsetMs', offsetMs);
    }
  } catch {
    // tolerate failure: keep the previous offset
  }
}
