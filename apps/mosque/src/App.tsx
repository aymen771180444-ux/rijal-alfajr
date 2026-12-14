import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Mosque } from '@rijal/core';
import { MoonStar, WifiOff } from 'lucide-react';
import { Button, markTourSeen, tourSeen } from '@rijal/ui';
import { HeroIcon, LangButton } from './components/ui';
import { HelpButton, MOSQUE_TOUR_KEY, mosqueTourSteps } from './components/Help';
import { UpdatePrompt } from './components/UpdatePrompt';
import { NeedSecret, Pending, Rejected } from './screens/Waiting';
import { Home } from './screens/Home';
import { ensureSession } from './lib/supabase';
import { fetchClockOffset, fetchMyMosque, fetchSecret } from './lib/api';
import {
  loadOffset,
  loadSecret,
  loadStoredMosque,
  storeMosque,
  storeOffset,
  storeSecret,
} from './lib/db';

// The register wizard (country/region lists, map) loads only for a new imam (C-06 bundle split).
const Register = lazy(() => import('./screens/Register').then((m) => ({ default: m.Register })));

type View =
  | { name: 'loading' }
  | { name: 'error' }
  | { name: 'register' }
  | { name: 'pending'; mosque: Mosque | null }
  | { name: 'rejected' }
  | { name: 'suspended' }
  | { name: 'secret'; mosque: Mosque }
  | { name: 'home'; mosque: Mosque; secret: Uint8Array };

/** C-15 demo mode: a practice mosque, always in its window, that belongs to no real mosque. */
function demoMosque(name: string, city: string, timeZone: string): Mosque {
  return {
    id: 'demo',
    name,
    city,
    country: 'DZ',
    region: '—',
    type: 'masjid',
    lat: 0,
    lng: 0,
    timeZone,
    fajrTime: '05:00',
    fajrMode: 'fixed',
    status: 'approved',
  };
}

/** `?demo=1` opens demo mode directly (handy for the owner and for screenshots). */
function demoFromUrl(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('demo') === '1';
  } catch {
    return false;
  }
}

export function App() {
  const { t } = useTranslation();
  const [view, setView] = useState<View>({ name: 'loading' });
  const [userId, setUserId] = useState('');
  const [offsetMs, setOffsetMs] = useState(0);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const [demo, setDemo] = useState(demoFromUrl);
  // C-15: the first-use tour shows once per device on the home screen, replayable from Help.
  const [touring, setTouring] = useState(() => !tourSeen(MOSQUE_TOUR_KEY));

  /** Resolve the state from the server (needs network) or fall back to what is stored on the device. */
  const resolve = useCallback(async (): Promise<View['name']> => {
    let last: View['name'] = 'loading';
    const show = (v: View) => {
      last = v.name;
      setView(v);
    };
    await (async () => {
      setBusy(true);
      try {
        const stored = await loadStoredMosque();
        const storedSecret = stored ? await loadSecret(stored.id) : null;
        setOffsetMs(await loadOffset());

        // Offline-first: an approved mosque with its secret on the device opens right away.
        if (stored && stored.status === 'approved' && storedSecret) {
          show({ name: 'home', mosque: stored, secret: storedSecret });
        }

        let uid: string;
        try {
          uid = await ensureSession();
        } catch {
          if (!(stored && storedSecret)) show({ name: 'error' });
          return;
        }
        setUserId(uid);

        void fetchClockOffset().then(
          (o) => {
            setOffsetMs(o);
            void storeOffset(o);
          },
          () => undefined,
        );

        let mosque: Mosque | null;
        try {
          mosque = await fetchMyMosque(uid);
        } catch {
          if (!(stored && storedSecret)) {
            if (stored?.status === 'pending') show({ name: 'pending', mosque: stored });
            else if (stored?.status === 'approved') show({ name: 'secret', mosque: stored });
            else show({ name: 'error' });
          }
          return;
        }
        if (!mosque) return show({ name: 'register' });
        await storeMosque(mosque);
        if (mosque.status === 'pending') return show({ name: 'pending', mosque });
        if (mosque.status === 'rejected') return show({ name: 'rejected' });
        // C-16 (D40): the owner can suspend a mosque; its code is no longer shown.
        if (mosque.status === 'suspended') return show({ name: 'suspended' });

        let secret = await loadSecret(mosque.id);
        if (!secret) {
          try {
            secret = await fetchSecret(mosque.id);
          } catch {
            secret = null;
          }
          if (secret) await storeSecret(mosque.id, secret);
        }
        if (!secret) return show({ name: 'secret', mosque });
        show({ name: 'home', mosque, secret });
      } finally {
        setBusy(false);
      }
    })();
    return last;
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void resolve();
  }, [resolve]);

  // Re-check when the connection returns or the pending screen is shown for a while.
  useEffect(() => {
    const onOnline = () => {
      if (view.name !== 'home') void resolve();
    };
    window.addEventListener('online', onOnline);
    const id = view.name === 'pending' ? setInterval(() => void resolve(), 60_000) : undefined;
    return () => {
      window.removeEventListener('online', onOnline);
      clearInterval(id);
    };
  }, [view.name, resolve]);

  return (
    <div className="app">
      <header className="topbar">
        <p className="brand" data-testid="app-name">
          <MoonStar size={18} strokeWidth={2} aria-hidden="true" />
          {t('appName.mosque')}
        </p>
        <span className="topbar-actions">
          <HelpButton
            onDemo={demo ? undefined : () => setDemo(true)}
            onReplayTour={view.name === 'home' && !demo ? () => setTouring(true) : undefined}
          />
          <LangButton />
        </span>
      </header>
      <main>
        {demo && (
          <Home
            mosque={demoMosque(
              t('mosque.demo.name'),
              t('mosque.demo.city'),
              Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
            )}
            secret={new Uint8Array(0)}
            userId={userId}
            offsetMs={offsetMs}
            demo
            onExitDemo={() => setDemo(false)}
          />
        )}
        {!demo && (
          <>
            {view.name === 'loading' && (
              <div className="screen center" data-testid="loading">
                <span className="spinner" aria-hidden="true" />
                <p className="t-callout t-secondary">{t('mosque.loading')}</p>
              </div>
            )}
            {view.name === 'error' && (
              <div className="screen center stack" data-testid="boot-error">
                <HeroIcon tone="sky">
                  <WifiOff size={44} strokeWidth={1.75} />
                </HeroIcon>
                <p className="t-body t-secondary">{t('mosque.boot.failed')}</p>
                <Button onClick={() => void resolve()} disabled={busy}>
                  {t('mosque.retry')}
                </Button>
              </div>
            )}
            {view.name === 'register' && (
              <Suspense
                fallback={
                  <div className="screen center">
                    <span className="spinner" aria-hidden="true" />
                  </div>
                }
              >
                <Register onSent={() => void resolve()} />
              </Suspense>
            )}
            {view.name === 'pending' && (
              <Pending mosque={view.mosque} onCheck={resolve} busy={busy} />
            )}
            {view.name === 'rejected' && <Rejected />}
            {view.name === 'suspended' && <Rejected suspended />}
            {view.name === 'secret' && <NeedSecret onRetry={() => void resolve()} busy={busy} />}
            {view.name === 'home' && (
              <Home
                mosque={view.mosque}
                secret={view.secret}
                userId={userId}
                offsetMs={offsetMs}
                tour={touring ? mosqueTourSteps(t) : null}
                onTourEnd={() => {
                  markTourSeen(MOSQUE_TOUR_KEY);
                  setTouring(false);
                }}
              />
            )}
          </>
        )}
      </main>
      <UpdatePrompt />
    </div>
  );
}
