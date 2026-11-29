import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import { Globe } from 'lucide-react';
import {
  BlockRow,
  IconButton,
  LanguageControl,
  ListGroup,
  Sheet,
  type PickerLabels,
} from '@rijal/ui';

type T = ReturnType<typeof useTranslation>['t'];

/** Strings for the shared pickers (shared keys from @rijal/core). */
export function pickerLabels(t: T): PickerLabels {
  return {
    search: t('ui.search'),
    empty: t('ui.noResults'),
    clear: t('ui.clear'),
    close: t('ui.close'),
  };
}

/** Globe button in the top bar; opens a small sheet with the language segmented control. */
export function LangButton() {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton label={t('language')} testId="lang-button" onClick={() => setOpen(true)}>
        <Globe size={22} strokeWidth={1.9} aria-hidden="true" />
      </IconButton>
      {open && (
        <Sheet
          title={t('language')}
          onClose={() => setOpen(false)}
          closeLabel={t('ui.close')}
          testId="lang-sheet"
        >
          <ListGroup>
            <BlockRow>
              <LanguageControl value={i18n.language} ariaLabel={t('language')} />
            </BlockRow>
          </ListGroup>
        </Sheet>
      )}
    </>
  );
}

/** Big round icon tile: the picture of a state screen (instead of emoji). */
export function HeroIcon({
  children,
  tone = 'gold',
}: {
  children: ReactNode;
  tone?: 'gold' | 'green' | 'sky' | 'red';
}) {
  return (
    <div className={`hero-icon hero-${tone}`} aria-hidden="true">
      {children}
    </div>
  );
}

/** Colored initial circle for a child row. */
export function Initial({ name }: { name: string }) {
  const colors = ['#f2c14e', '#5ac8fa', '#34c759', '#ff9f0a', '#bf5af2', '#ff6482'];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span className="initial" aria-hidden="true" style={{ background: colors[h % colors.length] }}>
      {Array.from(name.trim())[0] ?? ''}
    </span>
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
