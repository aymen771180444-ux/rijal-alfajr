import { useSyncExternalStore } from 'react';
import { getSyncSnapshot, subscribeSync, type SyncSnapshot } from './engine';

/** Live sync status for screens (7-day rule, last sync, a version that changes after each run). */
export function useSync(): SyncSnapshot {
  return useSyncExternalStore(subscribeSync, getSyncSnapshot);
}
