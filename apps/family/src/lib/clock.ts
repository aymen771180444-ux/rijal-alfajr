import { applyClockOffset, clockOffsetFrom } from '@rijal/core';
import { getMeta, setMeta } from './db';
import { fetchServerNow } from './supabase';

let offsetMs = 0;
let loaded = false;

/** Device time corrected by the last known server offset (CONTRACTS: Rotating code). */
export const nowMs = (): number => applyClockOffset(Date.now(), offsetMs);

/** Loads the saved offset once (works offline). */
export async function loadClock(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const saved = await getMeta<number>('clockOffsetMs');
    if (typeof saved === 'number' && Number.isFinite(saved)) offsetMs = saved;
  } catch {
    // keep 0
  }
}

/**
 * Calls the `time` Edge Function and stores `offsetMs = serverNow - deviceNow`.
 * Returns the server time (corrected now), or null when the server could not be reached.
 */
export async function refreshClock(): Promise<number | null> {
  try {
    await loadClock();
    const t = await fetchServerNow();
    if (!t) return null;
    const off = clockOffsetFrom(t.serverNow, t.sentAt, t.receivedAt);
    if (off !== null) {
      offsetMs = off;
      await setMeta('clockOffsetMs', offsetMs);
    }
    return t.serverNow;
  } catch {
    return null; // tolerate failure: keep the previous offset
  }
}
