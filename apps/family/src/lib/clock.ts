import { applyClockOffset, clockOffsetFrom } from '@rijal/core';
import { getMeta, setMeta } from './db';
import { fetchServerNow } from './supabase';

let offsetMs = 0;
let loaded = false;
/** True once the `time` function answered at least once on this phone (now or in an earlier session). */
let calibrated = false;

/** Device time corrected by the last known server offset (CONTRACTS: Rotating code). */
export const nowMs = (): number => applyClockOffset(Date.now(), offsetMs);

/** D-4 (C-10): false while the phone clock was never checked against the server. */
export const isClockCalibrated = (): boolean => calibrated;

/** The current offset (`serverNow - deviceNow`), 0 when never calibrated. */
export const clockOffsetMs = (): number => offsetMs;

/** Loads the saved offset once (works offline). */
export async function loadClock(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const saved = await getMeta<number>('clockOffsetMs');
    if (typeof saved === 'number' && Number.isFinite(saved)) {
      offsetMs = saved;
      calibrated = true; // the offset is only ever saved from a successful `time` call
    }
  } catch {
    // keep 0
  }
}

/**
 * Calls the `time` Edge Function and stores `offsetMs = serverNow - deviceNow`.
 * Returns the server time (corrected now), or null when the server could not be reached.
 * `timeoutMs` keeps a call before a scan short (D-4).
 */
export async function refreshClock(timeoutMs?: number): Promise<number | null> {
  try {
    await loadClock();
    const t = await fetchServerNow(timeoutMs);
    if (!t) return null;
    const off = clockOffsetFrom(t.serverNow, t.sentAt, t.receivedAt);
    if (off !== null) {
      offsetMs = off;
      calibrated = true;
      await setMeta('clockOffsetMs', offsetMs);
    }
    return t.serverNow;
  } catch {
    return null; // tolerate failure: keep the previous offset
  }
}
