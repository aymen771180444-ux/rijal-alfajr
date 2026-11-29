// Lazy chunks keep the first load small (C-06), but a scan can happen offline. The service worker
// precaches every chunk; this also warms them in memory right after start, so they work offline even
// before the worker is installed (first visit, private mode, blocked worker).
let done = false;

export function preloadLazyChunks(): void {
  if (done) return;
  done = true;
  const run = () => {
    void Promise.allSettled([
      import('../components/Scanner'),
      import('../components/Onboarding'),
      import('canvas-confetti'),
      import('qrcode'),
    ]);
  };
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number })
    .requestIdleCallback;
  if (idle) idle(run);
  else setTimeout(run, 500);
}
