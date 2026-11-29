import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { CircleExclamationPoint, Printer, X } from 'lucide-react';
import { encodeCardQR } from '@rijal/core';
import { ArtCards, Button, IconButton, ListGroup, ListRow } from '@rijal/ui';
import { Initial, QrSvg } from './ui';
import { fetchVisibleChildren, type ChildLite } from '../lib/api';
import type { TodayRow } from '../lib/db';

/** A4 sheet (D38): 3 columns × 5 rows of 55 mm inside 10 mm page margins = 15 cards per page. */
export const CARDS_PER_ROW = 3;
const ROWS_PER_PAGE = 5;
const PER_PAGE = CARDS_PER_ROW * ROWS_PER_PAGE;
/** Width of an A4 page in CSS px (210 mm at 96 dpi), for the on-screen preview scale. */
const A4_PX = (210 / 25.4) * 96;

interface CardChild {
  id: string;
  firstName: string;
}

/**
 * "Print cards" screen: choose children (present today, or registered by this imam) and print their
 * pocket cards on A4. Each card: QR `RAFC1|<childId>` (error correction H, 35 mm) and the first name
 * only (CONTRACTS "Pocket card QR"). The family app keeps its single-card print.
 */
export function PrintCards({
  userId,
  today,
  onClose,
}: {
  userId: string;
  today: TodayRow[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [mine, setMine] = useState<ChildLite[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const todayKids = useMemo(() => {
    const seen = new Set<string>();
    const out: CardChild[] = [];
    for (const r of today) {
      if (!r.childId || seen.has(r.childId)) continue;
      seen.add(r.childId);
      out.push({ id: r.childId, firstName: r.firstName });
    }
    return out;
  }, [today]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(todayKids.map((c) => c.id)));

  const load = () => {
    setLoadError(false);
    fetchVisibleChildren().then(
      (list) => setMine(list.filter((c) => c.guardianId === userId)),
      () => setLoadError(true),
    );
  };
  useEffect(load, [userId]);

  const mineOnly = useMemo(
    () =>
      (mine ?? [])
        .filter((c) => !todayKids.some((k) => k.id === c.id))
        .map((c) => ({ id: c.id, firstName: c.firstName })),
    [mine, todayKids],
  );
  const everyone = useMemo(() => [...todayKids, ...mineOnly], [todayKids, mineOnly]);
  const chosen = everyone.filter((c) => selected.has(c.id));
  const hasCards = chosen.length > 0;
  const pages: CardChild[][] = [];
  for (let i = 0; i < chosen.length; i += PER_PAGE) pages.push(chosen.slice(i, i + PER_PAGE));

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const setAll = (list: CardChild[], on: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      for (const c of list) {
        if (on) n.add(c.id);
        else n.delete(c.id);
      }
      return n;
    });

  // Esc closes; focus starts on the close button (this layer sits above the app like a sheet).
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    layer.current
      ?.querySelector<HTMLButtonElement>('[data-testid="cards-close"]')
      ?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, []);

  // The preview shows the real A4 pages scaled down to the screen width.
  const previewRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useLayoutEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / A4_PX));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasCards]);

  const section = (title: string, list: CardChild[], testId: string) => {
    const all = list.length > 0 && list.every((c) => selected.has(c.id));
    return (
      <ListGroup
        header={
          <span className="cards-head">
            <span>{title}</span>
            {list.length > 0 && (
              <button
                type="button"
                className="cards-all"
                data-testid={`${testId}-all`}
                onClick={() => setAll(list, !all)}
              >
                {all ? t('mosque.cards.none') : t('mosque.cards.all')}
              </button>
            )}
          </span>
        }
        testId={testId}
        className="no-print"
      >
        {list.length === 0 ? (
          <ListRow title={<span className="t-secondary">{t('mosque.cards.empty')}</span>} />
        ) : (
          list.map((c) => (
            <ListRow
              key={c.id}
              leading={<Initial name={c.firstName} />}
              title={c.firstName}
              checked={selected.has(c.id)}
              role="checkbox"
              ariaLabel={c.firstName}
              onClick={() => toggle(c.id)}
              testId={`cards-child-${c.id}`}
            />
          ))
        )}
      </ListGroup>
    );
  };

  return createPortal(
    <div
      ref={layer}
      className="cards-layer"
      data-testid="print-cards"
      data-modal-layer=""
      role="dialog"
      aria-modal="true"
      aria-label={t('mosque.cards.title')}
    >
      <div className="cards-scroll">
        <header className="cards-bar no-print">
          <h2 className="t-headline">{t('mosque.cards.title')}</h2>
          <IconButton label={t('mosque.close')} testId="cards-close" onClick={onClose}>
            <X size={20} strokeWidth={2.25} aria-hidden="true" />
          </IconButton>
        </header>
        <div className="cards-body">
          <div className="cards-hero no-print">
            <ArtCards />
            <p className="t-callout t-secondary">{t('mosque.cards.intro')}</p>
          </div>
          {section(t('mosque.cards.today'), todayKids, 'cards-today')}
          {loadError ? (
            <div className="form-error no-print" role="alert">
              <CircleExclamationPoint size={18} strokeWidth={2} aria-hidden="true" />
              <span>{t('mosque.add.loadFail')}</span>
              <Button variant="plain" size="small" onClick={load}>
                {t('mosque.retry')}
              </Button>
            </div>
          ) : mine === null ? (
            <p className="t-callout t-secondary t-center no-print">{t('mosque.add.loading')}</p>
          ) : (
            section(t('mosque.cards.mine'), mineOnly, 'cards-mine')
          )}
          {chosen.length > 0 && (
            <section className="a4-group">
              <h3 className="ui-group-header no-print">{t('mosque.cards.preview')}</h3>
              <div className="a4-preview" ref={previewRef}>
                <A4Sheet pages={pages} scale={scale} brand={t('appName.family')} />
              </div>
              <p className="ui-group-footer no-print" data-testid="cards-pages">
                {t('mosque.cards.pages', { count: pages.length })}
              </p>
            </section>
          )}
        </div>
        <div className="cards-dock no-print">
          <Button
            testId="cards-print"
            disabled={chosen.length === 0}
            icon={<Printer size={20} strokeWidth={2} aria-hidden="true" />}
            onClick={() => window.print()}
          >
            {t('mosque.cards.print', { count: chosen.length })}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function A4Sheet({ pages, scale, brand }: { pages: CardChild[][]; scale: number; brand: string }) {
  return (
    <div className="a4-sheet" data-testid="a4-sheet" style={{ zoom: scale }}>
      {pages.map((page, p) => (
        <section className="a4-page" key={p} data-testid="a4-page">
          <div className="a4-grid">
            {page.map((c) => (
              <div className="a4-card" key={c.id} data-testid="a4-card">
                <span className="a4-brand">{brand}</span>
                <QrSvg text={encodeCardQR(c.id)} ecc="H" className="a4-qr" testId="a4-qr" />
                <span className="a4-name">{c.firstName}</span>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
