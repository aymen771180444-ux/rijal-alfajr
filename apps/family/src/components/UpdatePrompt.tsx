import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from '../lib/useTranslation';

/**
 * "New version — reload" (registerType: 'prompt'). The new service worker waits until the user taps
 * reload, so nothing is swapped mid-scan. IndexedDB is never touched: pending days survive the update.
 */
export function UpdatePrompt() {
  const { t } = useTranslation();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <aside className="update-prompt ui-card" role="status" data-testid="update-prompt">
      <span className="t-subhead">{t('update.available')}</span>
      <button
        type="button"
        className="update-reload"
        data-testid="update-reload"
        onClick={() => {
          void updateServiceWorker(true);
          // A page the old worker never controlled gets no "controlling" event: reload anyway.
          setTimeout(() => window.location.reload(), 3000);
        }}
      >
        <RefreshCw size={16} strokeWidth={2.25} aria-hidden="true" />
        {t('update.reload')}
      </button>
    </aside>
  );
}
