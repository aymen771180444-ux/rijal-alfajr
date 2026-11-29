import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Mosque } from '@rijal/core';
import { LangSwitch } from './components/ui';
import { Register } from './screens/Register';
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

type View =
  | { name: 'loading' }
  | { name: 'error' }
  | { name: 'register' }
  | { name: 'pending' }
  | { name: 'rejected' }
  | { name: 'secret'; mosque: Mosque }
  | { name: 'home'; mosque: Mosque; secret: Uint8Array };

export function App() {
  const { t } = useTranslation();
  const [view, setView] = useState<View>({ name: 'loading' });
  const [userId, setUserId] = useState('');
  const [offsetMs, setOffsetMs] = useState(0);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  /** Resolve the state from the server (needs network) or fall back to what is stored on the device. */
  const resolve = useCallback(async () => {
    setBusy(true);
    try {
      const stored = await loadStoredMosque();
      const storedSecret = stored ? await loadSecret(stored.id) : null;
      setOffsetMs(await loadOffset());

      // Offline-first: an approved mosque with its secret on the device opens right away.
      if (stored && stored.status === 'approved' && storedSecret) {
        setView({ name: 'home', mosque: stored, secret: storedSecret });
      }

      let uid: string;
      try {
        uid = await ensureSession();
      } catch {
        if (!(stored && storedSecret)) setView({ name: 'error' });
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
          if (stored?.status === 'pending') setView({ name: 'pending' });
          else if (stored?.status === 'approved') setView({ name: 'secret', mosque: stored });
          else setView({ name: 'error' });
        }
        return;
      }
      if (!mosque) return setView({ name: 'register' });
      await storeMosque(mosque);
      if (mosque.status === 'pending') return setView({ name: 'pending' });
      if (mosque.status === 'rejected') return setView({ name: 'rejected' });

      let secret = await loadSecret(mosque.id);
      if (!secret) {
        try {
          secret = await fetchSecret(mosque.id);
        } catch {
          secret = null;
        }
        if (secret) await storeSecret(mosque.id, secret);
      }
      if (!secret) return setView({ name: 'secret', mosque });
      setView({ name: 'home', mosque, secret });
    } finally {
      setBusy(false);
    }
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
        <h1 data-testid="app-name">{t('appName.mosque')}</h1>
        <LangSwitch />
      </header>
      <main>
        {view.name === 'loading' && (
          <div className="screen center" data-testid="loading">
            <p className="muted">{t('mosque.loading')}</p>
          </div>
        )}
        {view.name === 'error' && (
          <div className="screen center stack" data-testid="boot-error">
            <p className="muted">{t('mosque.boot.failed')}</p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => void resolve()}
              disabled={busy}
            >
              {t('mosque.retry')}
            </button>
          </div>
        )}
        {view.name === 'register' && <Register onSent={() => void resolve()} />}
        {view.name === 'pending' && <Pending onCheck={() => void resolve()} busy={busy} />}
        {view.name === 'rejected' && <Rejected />}
        {view.name === 'secret' && <NeedSecret onRetry={() => void resolve()} busy={busy} />}
        {view.name === 'home' && (
          <Home mosque={view.mosque} secret={view.secret} userId={userId} offsetMs={offsetMs} />
        )}
      </main>
    </div>
  );
}
