import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { encodeCardQR } from '@rijal/core';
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
  return createPortal(
    <div className="print-layer" data-testid="print-card">
      <div className="print-panel">
        <h2 className="no-print">{t('mosque.print.title')}</h2>
        <p className="muted no-print">{t('mosque.print.hint')}</p>
        <div className="card-print">
          <QrSvg text={encodeCardQR(childId)} ecc="H" className="card-qr" testId="card-qr" />
          <div className="card-name">{firstName}</div>
        </div>
        <div className="row-between no-print">
          <button
            type="button"
            className="btn-primary"
            onClick={() => window.print()}
            data-testid="print-btn"
          >
            {t('mosque.print.btn')}
          </button>
          <button type="button" className="btn-ghost" onClick={onClose} data-testid="print-close">
            {t('mosque.close')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
