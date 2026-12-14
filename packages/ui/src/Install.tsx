import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

/** Chrome / Android's install event (not in the DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

/**
 * Call once at start-up (main.tsx): Chrome fires `beforeinstallprompt` early, often before the screen
 * that offers the install is shown. We keep the event and show our own button later (C-15).
 */
export function captureInstallPrompt(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

export function isIOSDevice(): boolean {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1; // iPadOS
}

export function isStandaloneApp(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  try {
    return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  } catch {
    return nav.standalone === true;
  }
}

/** 'android' = we can open the browser's install dialog; 'ios' = show the Share hint; null = nothing. */
export function useInstallMode(): 'android' | 'ios' | null {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  if (isStandaloneApp()) return null;
  if (deferred) return 'android';
  if (isIOSDevice()) return 'ios';
  return null;
}

function dismissed(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export interface InstallLabels {
  title: string;
  androidBody: string;
  iosBody: string;
  install: string;
  dismiss: string;
}

/**
 * "Install the app" card (C-15). Android/Chrome: our own button opens the browser's install dialog.
 * iOS Safari: a short "Share -> Add to Home Screen" hint. Dismissible; hidden once installed.
 * Show it only after a first successful step (the caller decides where), never on first paint.
 */
export function InstallCard({ labels, storageKey }: { labels: InstallLabels; storageKey: string }) {
  const mode = useInstallMode();
  const [hidden, setHidden] = useState(() => dismissed(storageKey));
  if (hidden || !mode) return null;
  const hide = () => {
    try {
      localStorage.setItem(storageKey, '1');
    } catch {
      // ignore
    }
    setHidden(true);
  };
  return (
    <aside className="ui-install ui-card" data-testid="install-card" data-mode={mode}>
      <span className="ui-install-icon" aria-hidden="true">
        {mode === 'ios' ? (
          <Share size={20} strokeWidth={2} />
        ) : (
          <Download size={20} strokeWidth={2} />
        )}
      </span>
      <div className="ui-install-text">
        <strong className="t-headline">{labels.title}</strong>
        <p className="t-subhead t-secondary">
          {mode === 'ios' ? labels.iosBody : labels.androidBody}
        </p>
        {mode === 'android' && (
          <button
            type="button"
            className="ui-btn ui-btn-filled ui-btn-small"
            data-testid="install-button"
            onClick={() => {
              const e = deferred;
              if (!e) return;
              void e
                .prompt()
                .then(() => e.userChoice)
                .then(
                  (c) => {
                    if (c.outcome === 'accepted') {
                      deferred = null;
                      notify();
                    }
                  },
                  () => undefined,
                );
            }}
          >
            {labels.install}
          </button>
        )}
      </div>
      <button
        type="button"
        className="ui-install-close"
        aria-label={labels.dismiss}
        data-testid="install-dismiss"
        onClick={hide}
      >
        <X size={18} strokeWidth={2.25} aria-hidden="true" />
      </button>
    </aside>
  );
}
