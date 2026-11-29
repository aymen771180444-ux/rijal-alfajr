import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { MoonStar, Printer } from 'lucide-react';
import { encodeCardQR } from '@rijal/core';
import { Button } from '@rijal/ui';
import { QrSvg } from './ui';

/** Printable pocket card: `RAFC1|<childId>`, error correction H, 4 cm wide, first name only. */
export function PrintCard({
  childId,
  firstName,
  onClose,
}: {
  childId: string;
  firstName: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  }, []);
  return createPortal(
    <div
      className="print-layer"
      data-testid="print-card"
      data-modal-layer=""
      role="dialog"
      aria-modal="true"
      aria-label={t('mosque.print.title')}
    >
      <div className="print-panel" ref={panel}>
        <h2 className="t-title2 no-print">{t('mosque.print.title')}</h2>
        <p className="t-subhead t-secondary no-print">{t('mosque.print.hint')}</p>
        <div className="card-print">
          <p className="card-brand no-print" aria-hidden="true">
            <MoonStar size={15} strokeWidth={2} />
            {t('appName.family')}
          </p>
          <QrSvg text={encodeCardQR(childId)} ecc="H" className="card-qr" testId="card-qr" />
          <div className="card-name">{firstName}</div>
        </div>
        <div className="print-actions no-print">
          <Button
            onClick={() => window.print()}
            testId="print-btn"
            icon={<Printer size={20} strokeWidth={2} aria-hidden="true" />}
          >
            {t('mosque.print.btn')}
          </Button>
          <Button variant="gray" onClick={onClose} testId="print-close">
            {t('mosque.close')}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
