import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import { LANGUAGES, setLanguage, type Language } from '@rijal/core';

const LABELS: Record<Language, string> = { ar: 'العربية', en: 'English', fr: 'Français' };

export function LangSwitch() {
  const { i18n } = useTranslation();
  return (
    <select
      className="lang-select"
      data-testid="lang-switch"
      aria-label="Language"
      value={i18n.language}
      onChange={(e) => setLanguage(e.target.value as Language)}
    >
      {LANGUAGES.map((l) => (
        <option key={l} value={l}>
          {LABELS[l]}
        </option>
      ))}
    </select>
  );
}

/** QR code drawn as an SVG from the qrcode module matrix (synchronous, crisp at any size). */
export function QrSvg({
  text,
  ecc,
  testId,
  className,
}: {
  text: string;
  ecc: 'M' | 'H';
  testId?: string;
  className?: string;
}) {
  const qr = QRCode.create(text, { errorCorrectionLevel: ecc });
  const size = qr.modules.size;
  const margin = 2;
  let d = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (qr.modules.get(r, c)) d += `M${c + margin} ${r + margin}h1v1h-1z`;
    }
  }
  const total = size + margin * 2;
  return (
    <svg
      className={className}
      data-testid={testId}
      data-payload={text}
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label="QR"
    >
      <rect width={total} height={total} fill="#fff" />
      <path d={d} fill="#0b1d3a" />
    </svg>
  );
}

export function Sheet({
  title,
  onClose,
  children,
  testId,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
}) {
  const { t } = useTranslation();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="sheet-backdrop">
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testId}
      >
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="btn-ghost" onClick={onClose} data-testid="sheet-close">
            {t('mosque.close')}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
