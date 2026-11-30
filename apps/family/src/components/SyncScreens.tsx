import { useState } from 'react';
import { DatabaseZap, WifiOff, X } from 'lucide-react';
import { Button } from '@rijal/ui';
import { reminderDue } from '@rijal/core';
import { useTranslation } from '../lib/useTranslation';
import { nowMs } from '../lib/clock';
import { deviceLocalDate } from '../lib/platform';

const DISMISS_KEY = 'rijal.syncReminderDismissedOn';
const DAY_MS = 24 * 60 * 60 * 1000;

function readDismissed(): string | null {
  try {
    return localStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

/** Whole days since the last successful sync (null before the first one). */
export function daysSince(lastSyncAt: number | null): number | null {
  if (lastSyncAt === null) return null;
  return Math.max(0, Math.floor((nowMs() - lastSyncAt) / DAY_MS));
}

/** Daily reminder (7-day rule): shown on the home screen once per day while offline too long. */
export function SyncReminder({ stale }: { stale: boolean }) {
  const { t } = useTranslation();
  const today = deviceLocalDate(nowMs());
  const [dismissed, setDismissed] = useState(readDismissed);
  if (!reminderDue(stale, dismissed, today)) return null;
  return (
    <aside className="banner ui-card sync-banner" role="status" data-testid="sync-reminder">
      <span className="banner-icon" aria-hidden="true">
        <WifiOff size={20} strokeWidth={2} />
      </span>
      <div className="banner-text">
        <strong className="t-headline">{t('family.sync.reminderTitle')}</strong>
        <p className="t-subhead t-secondary">{t('family.sync.reminderBody')}</p>
      </div>
      <button
        type="button"
        className="banner-close"
        aria-label={t('family.ios.dismiss')}
        data-testid="sync-reminder-close"
        onClick={() => {
          try {
            localStorage.setItem(DISMISS_KEY, today);
          } catch {
            // ignore: it just shows again
          }
          setDismissed(today);
        }}
      >
        <X size={18} strokeWidth={2.25} aria-hidden="true" />
      </button>
    </aside>
  );
}

/** Shown instead of the camera when the 7-day rule blocks new scans. */
export function SyncBlockedScreen({
  lastSyncAt,
  busy,
  onRetry,
  onBack,
}: {
  lastSyncAt: number | null;
  busy: boolean;
  onRetry: () => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const days = daysSince(lastSyncAt);
  return (
    <main className="screen center-screen" data-testid="sync-blocked">
      <div className="center-body">
        <div className="hero-icon hero-sky" aria-hidden="true">
          <WifiOff size={46} strokeWidth={1.75} />
        </div>
        <h1 className="t-title1 t-center">{t('family.sync.blockedTitle')}</h1>
        <p className="t-body t-secondary t-center">{t('family.sync.blockedBody')}</p>
        {days !== null && (
          <p className="t-subhead t-secondary t-center" data-testid="sync-days">
            {t('family.sync.lastSync', { count: days })}
          </p>
        )}
      </div>
      <div className="dock">
        <Button testId="sync-retry" disabled={busy} onClick={onRetry}>
          {t('family.sync.retry')}
        </Button>
        <Button variant="plain" testId="sync-blocked-back" onClick={onBack}>
          {t('family.scan.back')}
        </Button>
      </div>
    </main>
  );
}

/**
 * D-5 (C-10): IndexedDB is unavailable (private mode, blocked site data). Nothing can be saved, so
 * explain how to fix it instead of showing a blank screen. Works without storage (i18n falls back to Arabic).
 */
export function StorageBlockedScreen({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <main className="screen center-screen" data-testid="storage-blocked">
      <div className="center-body">
        <div className="hero-icon hero-sky" aria-hidden="true">
          <DatabaseZap size={46} strokeWidth={1.75} />
        </div>
        <h1 className="t-title1 t-center">{t('family.storage.title')}</h1>
        <p className="t-body t-secondary t-center">{t('family.storage.body')}</p>
      </div>
      <div className="dock">
        <Button testId="storage-retry" onClick={onRetry}>
          {t('family.storage.retry')}
        </Button>
      </div>
    </main>
  );
}
