import { useTranslation } from 'react-i18next';

export function Pending({ onCheck, busy }: { onCheck: () => void; busy: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="screen center stack" data-testid="pending-screen">
      <div className="big-icon" aria-hidden="true">
        ⏳
      </div>
      <h2>{t('mosque.pending.title')}</h2>
      <p className="muted">{t('mosque.pending.body')}</p>
      <button
        type="button"
        className="btn-primary"
        onClick={onCheck}
        disabled={busy}
        data-testid="pending-check"
      >
        {t('mosque.pending.check')}
      </button>
    </div>
  );
}

export function Rejected() {
  const { t } = useTranslation();
  return (
    <div className="screen center stack" data-testid="rejected-screen">
      <div className="big-icon" aria-hidden="true">
        🕊️
      </div>
      <h2>{t('mosque.rejected.title')}</h2>
      <p className="muted">{t('mosque.rejected.body')}</p>
    </div>
  );
}

export function NeedSecret({ onRetry, busy }: { onRetry: () => void; busy: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="screen center stack" data-testid="secret-screen">
      <div className="big-icon" aria-hidden="true">
        🔑
      </div>
      <h2>{t('mosque.secret.title')}</h2>
      <p className="muted">{t('mosque.secret.body')}</p>
      <button type="button" className="btn-primary" onClick={onRetry} disabled={busy}>
        {t('mosque.retry')}
      </button>
    </div>
  );
}
