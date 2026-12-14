import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Mosque } from '@rijal/core';
import { Hourglass, KeyRound, MessageCircleX } from 'lucide-react';
import { Button, ContactLinks, Sheet, useSheetClose } from '@rijal/ui';
import { HeroIcon } from '../components/ui';
import { mosqueTitle } from '../lib/geo';

export function Pending({
  mosque,
  onCheck,
  busy,
}: {
  mosque: Mosque | null;
  /** Asks the server again; resolves with the screen the app moved to. */
  onCheck: () => Promise<string>;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const [dialog, setDialog] = useState(false);
  const check = async () => {
    // D37: still pending after "check again" -> a friendly note instead of a silent no-op.
    if ((await onCheck()) === 'pending') setDialog(true);
  };
  return (
    <div className="screen center stack" data-testid="pending-screen">
      <HeroIcon>
        <Hourglass size={44} strokeWidth={1.75} />
      </HeroIcon>
      <h2 className="t-title1">{t('mosque.pending.title')}</h2>
      {mosque && (
        <p className="pending-mosque ui-badge ui-badge-gold" data-testid="pending-mosque">
          {mosqueTitle(mosque.name, mosque.city)}
        </p>
      )}
      <p className="t-body t-secondary">{t('mosque.pending.body')}</p>
      <Button onClick={() => void check()} disabled={busy} testId="pending-check">
        {t('mosque.pending.check')}
      </Button>
      {dialog && (
        <Sheet
          title={t('mosque.pending.dialogTitle')}
          onClose={() => setDialog(false)}
          closeLabel={t('mosque.close')}
          testId="pending-dialog"
        >
          <PendingNote />
        </Sheet>
      )}
    </div>
  );
}

function PendingNote() {
  const { t } = useTranslation();
  const close = useSheetClose();
  return (
    <div className="sheet-stack center-text pending-note">
      <HeroIcon tone="sky">
        <Hourglass size={38} strokeWidth={1.75} />
      </HeroIcon>
      <p className="t-body">{t('mosque.pending.dialogBody')}</p>
      <Button onClick={close} testId="pending-ok">
        {t('mosque.pending.dialogOk')}
      </Button>
    </div>
  );
}

export function Rejected({ suspended = false }: { suspended?: boolean }) {
  const { t } = useTranslation();
  const key = suspended ? 'mosque.suspended' : 'mosque.rejected';
  return (
    <div
      className="screen center stack"
      data-testid={suspended ? 'suspended-screen' : 'rejected-screen'}
    >
      <HeroIcon tone="red">
        <MessageCircleX size={44} strokeWidth={1.75} />
      </HeroIcon>
      <h2 className="t-title1">{t(`${key}.title`)}</h2>
      <p className="t-body t-secondary">{t(`${key}.body`)}</p>
      <div className="rejected-contact">
        <ContactLinks header={t('info.contact')} footer={t('info.contactFooter')} />
      </div>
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
