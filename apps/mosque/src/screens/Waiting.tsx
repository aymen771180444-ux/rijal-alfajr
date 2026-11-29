import { useTranslation } from 'react-i18next';
import { Hourglass, KeyRound, MessageCircleX } from 'lucide-react';
import { Button } from '@rijal/ui';
import { HeroIcon } from '../components/ui';

export function Pending({ onCheck, busy }: { onCheck: () => void; busy: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="screen center stack" data-testid="pending-screen">
      <HeroIcon>
        <Hourglass size={44} strokeWidth={1.75} />
      </HeroIcon>
      <h2 className="t-title1">{t('mosque.pending.title')}</h2>
      <p className="t-body t-secondary">{t('mosque.pending.body')}</p>
      <Button onClick={onCheck} disabled={busy} testId="pending-check">
        {t('mosque.pending.check')}
      </Button>
    </div>
  );
}

export function Rejected() {
  const { t } = useTranslation();
  return (
    <div className="screen center stack" data-testid="rejected-screen">
      <HeroIcon tone="red">
        <MessageCircleX size={44} strokeWidth={1.75} />
      </HeroIcon>
      <h2 className="t-title1">{t('mosque.rejected.title')}</h2>
      <p className="t-body t-secondary">{t('mosque.rejected.body')}</p>
    </div>
  );
}

export function NeedSecret({ onRetry, busy }: { onRetry: () => void; busy: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="screen center stack" data-testid="secret-screen">
      <HeroIcon>
        <KeyRound size={44} strokeWidth={1.75} />
      </HeroIcon>
      <h2 className="t-title1">{t('mosque.secret.title')}</h2>
      <p className="t-body t-secondary">{t('mosque.secret.body')}</p>
      <Button onClick={onRetry} disabled={busy}>
        {t('mosque.retry')}
      </Button>
    </div>
  );
}
