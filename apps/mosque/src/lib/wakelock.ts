import { useEffect } from 'react';

interface WakeLockSentinelLike {
  release(): Promise<void>;
}
interface WakeLockNav {
  wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
}

/** Keeps the screen awake while mounted (where supported); re-acquires when the tab becomes visible again. */
export function useWakeLock(): void {
  useEffect(() => {
    const nav = navigator as unknown as WakeLockNav;
    const wl = nav.wakeLock;
    if (!wl) return;
    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        const s = await wl.request('screen');
        if (cancelled) void s.release().catch(() => undefined);
        else sentinel = s;
      } catch {
        /* denied or unsupported: the screen may sleep, nothing else breaks */
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    void acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel?.release().catch(() => undefined);
    };
  }, []);
}
